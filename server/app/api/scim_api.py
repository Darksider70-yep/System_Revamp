import hmac
import secrets
from typing import Optional, List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from server.app.core.database import get_db
from server.app.core.config import settings
from server.app.models.models import AdminUser, Organization, AuditLog
from server.app.auth.password import hash_password

router = APIRouter(prefix="/api/v2/scim/v2", tags=["SCIM 2.0 Directory Ingestion (RFC 7644)"])
scim_security = HTTPBearer(auto_error=False)


def verify_scim_token(credentials: Optional[HTTPAuthorizationCredentials] = Depends(scim_security)):
    """Enforces RFC 7644 Bearer token authorization for SCIM directory endpoints."""
    if not settings.SCIM_ENABLED:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="SCIM 2.0 directory ingestion is currently disabled on this server.",
        )
    if not credentials or not hmac.compare_digest(credentials.credentials, settings.SCIM_BEARER_TOKEN):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Invalid SCIM Bearer Token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return credentials.credentials


def user_to_scim_resource(user: AdminUser) -> Dict[str, Any]:
    """Serializes an AdminUser into RFC 7643 User Schema."""
    name_parts = (user.name or "").split()
    given_name = name_parts[0] if name_parts else ""
    family_name = name_parts[-1] if len(name_parts) > 1 else ""

    return {
        "schemas": ["urn:ietf:params:scim:schemas:core:2.0:User"],
        "id": user.id,
        "externalId": user.scim_external_id or user.id,
        "userName": user.email,
        "name": {
            "formatted": user.name or user.email,
            "givenName": given_name,
            "familyName": family_name,
        },
        "emails": [
            {
                "value": user.email,
                "type": "work",
                "primary": True,
            }
        ],
        "roles": [
            {
                "value": user.role,
                "primary": True,
            }
        ],
        "active": bool(user.is_active),
        "meta": {
            "resourceType": "User",
            "created": user.created_at.isoformat() if user.created_at else "",
            "location": f"/api/v2/scim/v2/Users/{user.id}",
        },
    }


@router.get("/Users")
def list_scim_users(
    startIndex: int = Query(1, ge=1),
    count: int = Query(50, ge=1, le=200),
    filter: Optional[str] = Query(None),
    db: Session = Depends(get_db),
    _: str = Depends(verify_scim_token),
):
    query = db.query(AdminUser)
    if filter and "userName eq" in filter:
        # e.g. filter='userName eq "user@domain.com"'
        parts = filter.split('"')
        if len(parts) >= 2:
            query = query.filter(AdminUser.email == parts[1].strip().lower())

    total_results = query.count()
    offset = startIndex - 1
    users = query.offset(offset).limit(count).all()

    resources = [user_to_scim_resource(u) for u in users]
    return {
        "schemas": ["urn:ietf:params:scim:api:messages:2.0:ListResponse"],
        "totalResults": total_results,
        "startIndex": startIndex,
        "itemsPerPage": len(resources),
        "Resources": resources,
    }


@router.get("/Users/{user_id}")
def get_scim_user(
    user_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(verify_scim_token),
):
    user = db.query(AdminUser).filter(AdminUser.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"User {user_id} not found")
    return user_to_scim_resource(user)


@router.post("/Users", status_code=201)
def create_scim_user(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(verify_scim_token),
):
    email = payload.get("userName") or ""
    if not email and "emails" in payload and payload["emails"]:
        email = payload["emails"][0].get("value", "")
    email = email.strip().lower()

    if not email:
        raise HTTPException(status_code=400, detail="userName or primary email is required")

    existing = db.query(AdminUser).filter(AdminUser.email == email).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"User with email '{email}' already exists")

    org = db.query(Organization).first()
    if not org:
        org = Organization(name="Enterprise Organization")
        db.add(org)
        db.flush()

    name_data = payload.get("name", {})
    formatted_name = name_data.get("formatted") or f"{name_data.get('givenName', '')} {name_data.get('familyName', '')}".strip() or email.split("@")[0]

    roles = payload.get("roles", [])
    assigned_role = roles[0].get("value", "LabAdmin") if roles else "LabAdmin"
    if assigned_role not in ("SuperAdmin", "OrgAdmin", "LabAdmin", "LabOperator"):
        assigned_role = "LabAdmin"

    new_user = AdminUser(
        org_id=org.id,
        email=email,
        name=formatted_name,
        password_hash=hash_password(secrets.token_urlsafe(32)),
        role=assigned_role,
        scim_external_id=payload.get("externalId") or payload.get("id"),
        is_active=bool(payload.get("active", True)),
    )
    db.add(new_user)
    db.commit()

    return user_to_scim_resource(new_user)


@router.patch("/Users/{user_id}")
def patch_scim_user(
    user_id: str,
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
    _: str = Depends(verify_scim_token),
):
    user = db.query(AdminUser).filter(AdminUser.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"User {user_id} not found")

    operations = payload.get("Operations", [])
    for op in operations:
        op_type = op.get("op", "").lower()
        path = op.get("path", "")
        value = op.get("value")

        if op_type in ("replace", "add"):
            if path == "active" or (isinstance(value, dict) and "active" in value):
                active_val = value if path == "active" else value["active"]
                user.is_active = bool(active_val)
            elif path in ("roles", "role") or (isinstance(value, dict) and "roles" in value):
                role_val = value if path in ("roles", "role") else value.get("roles")
                allowed_roles = {"SuperAdmin", "OrgAdmin", "LabAdmin", "LabOperator"}
                if isinstance(role_val, list) and role_val:
                    candidate = role_val[0].get("value", user.role)
                    if candidate in allowed_roles:
                        user.role = candidate
                elif isinstance(role_val, str) and role_val in allowed_roles:
                    user.role = role_val

    db.commit()
    return user_to_scim_resource(user)


@router.delete("/Users/{user_id}", status_code=204)
def delete_scim_user(
    user_id: str,
    db: Session = Depends(get_db),
    _: str = Depends(verify_scim_token),
):
    user = db.query(AdminUser).filter(AdminUser.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail=f"User {user_id} not found")

    # In enterprise directories, de-activate instead of hard deleting to preserve historical audit logs
    user.is_active = False
    db.commit()
    return None
