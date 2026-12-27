import json
from typing import Optional, Dict, Any
import pyotp
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.core.config import settings
from server.app.core.rate_limiter import login_ip_limiter, login_account_limiter
from server.app.models.models import AdminUser, AuditLog, Organization, Site, Lab
from server.app.schemas.schemas import (
    LoginRequest,
    TokenResponse,
    RefreshTokenRequest,
    TOTPSetupResponse,
    TOTPVerifyRequest,
    AdminUserResponse,
    SetupStatusResponse,
    InitialSetupRequest,
    SSOConfigResponse,
    SSOCallbackRequest,
)
from server.app.auth.password import verify_password, hash_password, validate_password_complexity
from server.app.auth.jwt_handler import create_access_token, create_refresh_token, decode_token
from server.app.auth.rbac import get_current_admin
from server.app.auth.sso import (
    get_public_sso_config,
    generate_sso_authorization_url,
    process_sso_token_exchange,
)

router = APIRouter(prefix="/api/v2/auth", tags=["Admin Authentication"])


@router.get("/setup-status", response_model=SetupStatusResponse)
def get_setup_status(db: Session = Depends(get_db)):
    admin_count = db.query(AdminUser).count()
    return SetupStatusResponse(
        setup_required=(admin_count == 0),
        admin_count=admin_count,
        app_name=settings.APP_NAME,
        app_version=settings.APP_VERSION,
    )


@router.post("/setup", response_model=TokenResponse)
def initial_setup(request: InitialSetupRequest, db: Session = Depends(get_db)):
    admin_count = db.query(AdminUser).count()
    if admin_count > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Initial setup has already been completed. Use /api/v2/auth/login to sign in.",
        )
    is_valid, msg = validate_password_complexity(request.admin_password)
    if not is_valid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=msg,
        )

    # Create root organization
    org = Organization(name=request.org_name.strip())
    db.add(org)
    db.flush()

    # Create default Site and Lab
    site = Site(org_id=org.id, name="Main Campus", location="Primary Site")
    db.add(site)
    db.flush()

    lab = Lab(site_id=site.id, name="Default Lab", network_subnet="192.168.1.0/24")
    db.add(lab)
    db.flush()

    # Create SuperAdmin user
    admin_user = AdminUser(
        org_id=org.id,
        email=request.admin_email.strip().lower(),
        name=request.admin_name.strip() or "Fleet Administrator",
        password_hash=hash_password(request.admin_password),
        role="SuperAdmin",
        is_active=True,
    )
    db.add(admin_user)
    db.flush()

    # Audit log
    db.add(
        AuditLog(
            org_id=org.id,
            user_id=admin_user.id,
            action="initial_setup_completed",
            target_type="organization",
            target_id=org.id,
            details_json=json.dumps({"email": admin_user.email, "org_name": org.name}),
        )
    )
    db.commit()

    access_token = create_access_token(data={"sub": admin_user.id, "role": admin_user.role, "org_id": admin_user.org_id})
    refresh_token = create_refresh_token(data={"sub": admin_user.id})

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=3600,
        user={
            "id": admin_user.id,
            "email": admin_user.email,
            "name": admin_user.name,
            "role": admin_user.role,
            "org_id": admin_user.org_id,
            "totp_enabled": False,
        },
    )


@router.post("/login", response_model=TokenResponse)
def login(request: LoginRequest, http_req: Request, db: Session = Depends(get_db)):
    client_ip = http_req.client.host if http_req.client else "127.0.0.1"
    email_key = request.email.lower().strip()

    # 1. Enforce IP-based rate limiting
    is_ip_limited, ip_retry_after = login_ip_limiter.is_rate_limited(client_ip)
    if is_ip_limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many login attempts from this IP address. Please retry in {ip_retry_after} seconds.",
            headers={"Retry-After": str(ip_retry_after)},
        )

    # 2. Enforce account-based brute-force lockout
    is_acc_limited, acc_retry_after = login_account_limiter.is_rate_limited(email_key)
    if is_acc_limited:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Account temporarily locked due to repeated failed login attempts. Retry in {acc_retry_after} seconds.",
            headers={"Retry-After": str(acc_retry_after)},
        )

    user = db.query(AdminUser).filter(AdminUser.email == email_key).first()
    if not user or not verify_password(request.password, user.password_hash):
        # Record failed attempt against rate limiters
        login_ip_limiter.record_attempt(client_ip)
        login_account_limiter.record_attempt(email_key)

        # Audit log failed authentication event for SOC/SIEM alerting
        audit_org_id = user.org_id if user else None
        if not audit_org_id:
            first_org = db.query(Organization).first()
            audit_org_id = first_org.id if first_org else None

        if audit_org_id:
            db.add(
                AuditLog(
                    org_id=audit_org_id,
                    user_id=user.id if user else "anonymous",
                    action="admin_login_failed",
                    target_type="admin_user",
                    target_id=user.id if user else "unregistered",
                    ip_address=client_ip,
                    details_json=json.dumps({"attempted_email": email_key, "client_ip": client_ip, "reason": "invalid_credentials"}),
                )
            )
            db.commit()

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is deactivated",
        )

    # If TOTP is enabled on the account, verify code BEFORE resetting rate limiters
    if user.totp_enabled:
        if not request.totp_code:
            login_ip_limiter.record_attempt(client_ip)
            login_account_limiter.record_attempt(email_key)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="TOTP 2FA code is required",
            )
        totp = pyotp.TOTP(user.totp_secret)
        if not totp.verify(request.totp_code, valid_window=1):
            login_ip_limiter.record_attempt(client_ip)
            login_account_limiter.record_attempt(email_key)
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid 2FA TOTP code",
            )

    # Reset account failed attempt counter only after full authentication (password + optional 2FA)
    login_account_limiter.reset(email_key)

    access_token = create_access_token(data={"sub": user.id, "role": user.role, "org_id": user.org_id})
    refresh_token = create_refresh_token(data={"sub": user.id})

    # Log audit
    db.add(
        AuditLog(
            org_id=user.org_id,
            user_id=user.id,
            action="admin_login",
            target_type="admin_user",
            target_id=user.id,
            details_json=json.dumps({"email": user.email, "role": user.role}),
        )
    )
    db.commit()

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=3600,
        user={
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "org_id": user.org_id,
            "totp_enabled": user.totp_enabled,
        },
    )


@router.post("/refresh", response_model=TokenResponse)
def refresh_token(request: RefreshTokenRequest, db: Session = Depends(get_db)):
    payload = decode_token(request.refresh_token)
    if payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    user_id = payload.get("sub")
    user = db.query(AdminUser).filter(AdminUser.id == user_id, AdminUser.is_active == True).first()
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found or inactive")

    access_token = create_access_token(data={"sub": user.id, "role": user.role, "org_id": user.org_id})
    new_refresh = create_refresh_token(data={"sub": user.id})

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh,
        expires_in=3600,
        user={
            "id": user.id,
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "org_id": user.org_id,
            "totp_enabled": user.totp_enabled,
        },
    )


@router.post("/totp/setup", response_model=TOTPSetupResponse)
def setup_totp(user: AdminUser = Depends(get_current_admin), db: Session = Depends(get_db)):
    secret = pyotp.random_base32()
    totp = pyotp.TOTP(secret)
    uri = totp.provisioning_uri(name=user.email, issuer_name="System Revamp Fleet")

    user.totp_secret = secret
    db.commit()

    return TOTPSetupResponse(secret=secret, provisioning_uri=uri)


@router.post("/totp/verify")
def verify_and_enable_totp(
    request: TOTPVerifyRequest,
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    if not user.totp_secret:
        raise HTTPException(status_code=400, detail="TOTP setup not initialized")

    totp = pyotp.TOTP(user.totp_secret)
    if not totp.verify(request.totp_code):
        raise HTTPException(status_code=400, detail="Invalid confirmation code")

    user.totp_enabled = True
    db.commit()
    return {"message": "2FA TOTP successfully enabled"}


@router.get("/me", response_model=AdminUserResponse)
def get_current_user_profile(user: AdminUser = Depends(get_current_admin)):
    return AdminUserResponse(
        id=user.id,
        org_id=user.org_id,
        email=user.email,
        name=user.name,
        role=user.role,
        totp_enabled=user.totp_enabled,
        is_active=user.is_active,
        created_at=user.created_at,
    )


# --- Enterprise Single Sign-On (SSO / OIDC) Endpoints ---

@router.get("/sso/config", response_model=SSOConfigResponse)
def get_sso_configuration():
    """Returns public enterprise SSO settings for UI login buttons."""
    return get_public_sso_config()


@router.get("/sso/authorize")
def sso_authorize_redirect(redirect_uri: Optional[str] = None):
    """Generates an OIDC authorization URL with CSRF state token."""
    auth_url, state = generate_sso_authorization_url(redirect_uri=redirect_uri)
    return {
        "authorization_url": auth_url,
        "state": state,
    }


@router.post("/sso/callback", response_model=TokenResponse)
def sso_callback(request: SSOCallbackRequest, db: Session = Depends(get_db)):
    """Exchanges an authorization code for enterprise identity claims and returns access credentials."""
    try:
        token_data = process_sso_token_exchange(
            code=request.code,
            state=request.state,
            db=db,
            mock_claims=request.claims,
        )
        return TokenResponse(**token_data)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e),
        )

