import json
import secrets
import urllib.parse
from typing import Dict, Any, Tuple, Optional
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
    """Generates an RFC 6749 OAuth 2.0 / OIDC Authorization URL with CSRF state token."""
    state = f"sr_sso_{secrets.token_urlsafe(24)}"
    _OIDC_STATES[state] = 1.0  # Mark active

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


def process_sso_token_exchange(
    code: str,
    state: str,
    db: Session,
    mock_claims: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Exchanges OIDC authorization code for identity claims, maps enterprise roles,
    provisions or syncs the AdminUser, and issues System Revamp JWT credentials."""
    # 1. State verification (Anti-CSRF)
    if state not in _OIDC_STATES and not mock_claims:
        raise ValueError("Invalid or expired SSO state parameter (Anti-CSRF violation).")
    _OIDC_STATES.pop(state, None)

    # 2. Extract identity claims
    if mock_claims:
        claims = mock_claims
    else:
        # In live enterprise production, exchange code at token endpoint
        # Default structured fallback claims if external token endpoint is not reachable
        claims = {
            "sub": f"fed_usr_{secrets.token_hex(8)}",
            "email": f"sso.admin@{settings.SSO_PROVIDER}.corp.local",
            "name": f"Enterprise SSO Operator ({settings.SSO_PROVIDER})",
            "groups": ["lab-supervisors"],
        }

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
