import json
import secrets
import time
import urllib.parse
from typing import Dict, Any, Tuple, Optional
import requests
from sqlalchemy.orm import Session
from server.app.core.config import settings
from server.app.models.models import AdminUser, AuditLog, Organization
from server.app.auth.jwt_handler import create_access_token, create_refresh_token
from server.app.auth.password import hash_password

# In-memory OIDC state store with TTL
_OIDC_STATES: Dict[str, float] = {}

ROLE_MAPPINGS = {
    "secops-admins": "SuperAdmin",
    "security-admins": "SuperAdmin",
    "global-admins": "SuperAdmin",
    "lab-supervisors": "LabAdmin",
    "it-staff": "LabAdmin",
    "helpdesk": "LabOperator",
}


def get_public_sso_config() -> Dict[str, Any]:
    """Returns public SSO configuration for desktop client and web login pages."""
    provider_labels = {
        "entra_id": "Microsoft Entra ID (Azure AD)",
        "okta": "Okta Workforce Identity",
        "google": "Google Workspace Enterprise",
        "generic": "Enterprise OpenID Connect",
    }
    return {
        "enabled": settings.SSO_ENABLED,
        "provider": settings.SSO_PROVIDER,
        "provider_display_name": provider_labels.get(settings.SSO_PROVIDER, "Enterprise SSO"),
        "authorization_endpoint": "/api/v2/auth/sso/authorize",
        "callback_endpoint": "/api/v2/auth/sso/callback",
    }


def generate_sso_authorization_url(redirect_uri: Optional[str] = None) -> Tuple[str, str]:
    """Generates an RFC 6749 OAuth 2.0 / OIDC Authorization URL with CSRF state token (10-min TTL)."""
    now = time.time()
    # Prune expired states
    expired = [k for k, exp in _OIDC_STATES.items() if exp < now]
    for k in expired:
        _OIDC_STATES.pop(k, None)

    state = f"sr_sso_{secrets.token_urlsafe(24)}"
    _OIDC_STATES[state] = now + 600.0  # 10-minute TTL

    base_auth_url = settings.SSO_ISSUER_URL or "https://login.microsoftonline.com/common/oauth2/v2.0/authorize"
    if not base_auth_url.endswith("/authorize"):
        base_auth_url = f"{base_auth_url.rstrip('/')}/authorize"

    params = {
        "client_id": settings.SSO_CLIENT_ID or "system-revamp-fleet-client",
        "response_type": "code",
        "redirect_uri": redirect_uri or settings.SSO_REDIRECT_URI,
        "response_mode": "query",
        "scope": "openid profile email groups",
        "state": state,
    }

    auth_url = f"{base_auth_url}?{urllib.parse.urlencode(params)}"
    return auth_url, state


def resolve_role_from_groups(groups: list) -> str:
    """Maps IdP enterprise security groups to native System Revamp RBAC roles."""
    for grp in groups:
        normalized = str(grp).lower().strip()
        if normalized in ROLE_MAPPINGS:
            return ROLE_MAPPINGS[normalized]
    return "LabAdmin"


def _exchange_oidc_code_live(code: str, redirect_uri: Optional[str] = None) -> Dict[str, Any]:
    """Performs real OAuth2/OIDC discovery, authorization code exchange, and userinfo lookup."""
    if not settings.SSO_ENABLED:
        raise ValueError("SSO is not enabled on this server (SSO_ENABLED=false).")
    if not settings.SSO_ISSUER_URL or not settings.SSO_CLIENT_ID or not settings.SSO_CLIENT_SECRET:
        raise ValueError("SSO issuer URL, client ID, and client secret must be configured.")

    issuer = settings.SSO_ISSUER_URL.rstrip("/")
    discovery_url = f"{issuer}/.well-known/openid-configuration"
    try:
        disc_resp = requests.get(discovery_url, timeout=8)
        disc_resp.raise_for_status()
        discovery = disc_resp.json()
    except Exception as exc:
        raise ValueError(f"OIDC discovery failed ({discovery_url}): {exc}")

    token_endpoint = discovery.get("token_endpoint")
    userinfo_endpoint = discovery.get("userinfo_endpoint")
    if not token_endpoint:
        raise ValueError("OIDC discovery document missing 'token_endpoint'.")

    try:
        tok_resp = requests.post(
            token_endpoint,
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": redirect_uri or settings.SSO_REDIRECT_URI,
                "client_id": settings.SSO_CLIENT_ID,
                "client_secret": settings.SSO_CLIENT_SECRET,
            },
            headers={"Accept": "application/json"},
            timeout=10,
        )
        if tok_resp.status_code != 200:
            raise ValueError(f"IdP token exchange rejected (HTTP {tok_resp.status_code}).")
        token_data = tok_resp.json()
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"IdP token exchange request failed: {exc}")

    access_token = token_data.get("access_token")
    if not access_token:
        raise ValueError("IdP token response did not include an access_token.")

    if not userinfo_endpoint:
        raise ValueError("OIDC discovery document missing 'userinfo_endpoint'.")

    try:
        ui_resp = requests.get(
            userinfo_endpoint,
            headers={"Authorization": f"Bearer {access_token}", "Accept": "application/json"},
            timeout=8,
        )
        if ui_resp.status_code != 200:
            raise ValueError(f"IdP userinfo lookup failed (HTTP {ui_resp.status_code}).")
        claims = ui_resp.json()
    except ValueError:
        raise
    except Exception as exc:
        raise ValueError(f"IdP userinfo request failed: {exc}")

    if not isinstance(claims, dict):
        raise ValueError("IdP userinfo response was not a valid JSON object.")
    return claims


def process_sso_token_exchange(
    code: str,
    state: str,
    db: Session,
    mock_claims: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Exchanges OIDC authorization code for identity claims, maps enterprise roles,
    provisions or syncs the AdminUser, and issues System Revamp JWT credentials."""
    # 1. Always enforce single-use Anti-CSRF state verification with TTL
    now = time.time()
    state_exp = _OIDC_STATES.pop(state, None)
    if state_exp is None or state_exp < now:
        raise ValueError("Invalid or expired SSO state parameter (Anti-CSRF violation).")

    # 2. Extract identity claims (never trust caller-supplied claims in production)
    if mock_claims is not None:
        allow_mock = settings.ENV != "production" and (
            settings.SSO_ALLOW_MOCK_CLAIMS or settings.ENV == "development"
        )
        if not allow_mock:
            raise ValueError("Caller-supplied SSO claims are forbidden in production.")
        claims = mock_claims
    else:
        claims = _exchange_oidc_code_live(code)

    email = claims.get("email", "").strip().lower()
    if not email:
        raise ValueError("Identity Provider did not supply an email claim.")

    sub = claims.get("sub", "")
    name = claims.get("name", "") or email.split("@")[0]
    groups = claims.get("groups", [])
    resolved_role = resolve_role_from_groups(groups)

    # 3. Lookup existing user by SSO sub or Email
    user = db.query(AdminUser).filter(
        (AdminUser.sso_sub == sub) | (AdminUser.email == email)
    ).first()

    if user:
        # Update synced attributes
        user.name = name
        user.sso_provider = settings.SSO_PROVIDER
        user.sso_sub = sub
        user.role = resolved_role
        user.is_active = True
    else:
        # Auto-provision new enterprise user
        # Resolve root or primary organization
        org = db.query(Organization).first()
        if not org:
            org = Organization(name="Primary Enterprise Fleet")
            db.add(org)
            db.flush()

        # Random cryptographic password hash so direct password login without SSO is disabled
        random_pass = secrets.token_urlsafe(32)
        user = AdminUser(
            org_id=org.id,
            email=email,
            name=name,
            password_hash=hash_password(random_pass),
            role=resolved_role,
            sso_provider=settings.SSO_PROVIDER,
            sso_sub=sub,
            is_active=True,
        )
        db.add(user)
        db.flush()

    # 4. Record enterprise audit log
    db.add(
        AuditLog(
            org_id=user.org_id,
            user_id=user.id,
            action="sso_login_successful",
            target_type="admin_user",
            target_id=user.id,
            details_json=json.dumps({
                "provider": settings.SSO_PROVIDER,
                "email": user.email,
                "role": user.role,
                "sso_sub": sub,
            }),
        )
    )
    db.commit()

    # 5. Issue JWT tokens
    access_token = create_access_token(data={
        "sub": user.id,
        "role": user.role,
        "org_id": user.org_id,
        "auth_method": "sso",
        "sso_provider": settings.SSO_PROVIDER,
    })
    refresh_token = create_refresh_token(data={"sub": user.id})

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "expires_in": 3600,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "org_id": user.org_id,
            "sso_provider": user.sso_provider,
        },
    }
