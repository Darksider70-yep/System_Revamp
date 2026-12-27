import hashlib
import ipaddress
import json
import logging
import secrets
import socket
import urllib.parse
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, Query, Response, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, HttpUrl
from sqlalchemy.orm import Session

logger = logging.getLogger("systemrevamp.siem_api")

from server.app.core.config import settings
from server.app.core.database import get_db, get_read_db
from server.app.models.models import (
    SecurityIncident,
    ThreatReputation,
    WebhookSubscription,
    Device,
    Lab,
    Site,
    AdminUser,
    Organization,
)
from server.app.auth.jwt_handler import decode_token
from server.app.auth.rbac import get_current_admin, require_role
from server.app.services.siem_exporter import (
    format_cef_event,
    format_rfc5424_syslog,
    format_splunk_hec_event,
)
from server.app.services.stix_exporter import export_incidents_to_stix_bundle
from server.app.services.webhook_dispatcher import (
    dispatch_event_to_webhooks,
    send_test_ping,
)

router = APIRouter(prefix="/api/v2/siem", tags=["SIEM, SOC & Threat Sharing Integrations"])

security_bearer = HTTPBearer(auto_error=False)


# --- Reporter Dependency ---

class IncidentReporter:
    def __init__(self, device: Optional[Device] = None, admin: Optional[AdminUser] = None):
        self.device = device
        self.admin = admin


async def get_incident_reporter(
    x_device_token: Optional[str] = Header(None, alias="X-Device-Token"),
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: Session = Depends(get_db),
) -> IncidentReporter:
    """Authenticates the incident reporter via either hardware Device Token or Admin Bearer JWT."""
    # 1. Device Token Authentication (Hardware Endpoints / Canary Guard)
    if x_device_token:
        token_hash = hashlib.sha256(x_device_token.encode("utf-8")).hexdigest()
        device = db.query(Device).filter(
            Device.device_token_hash == token_hash,
            Device.is_enrolled == True,
        ).first()
        if device:
            return IncidentReporter(device=device)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Device token is invalid or revoked",
        )

    # 2. Bearer Admin/SOC Token Authentication (SOC Analyst / Ingestion Pipeline)
    if credentials and credentials.credentials:
        try:
            payload = decode_token(credentials.credentials)
            user_id = payload.get("sub")
            if user_id:
                user = db.query(AdminUser).filter(AdminUser.id == user_id, AdminUser.is_active == True).first()
                if user:
                    return IncidentReporter(admin=user)
        except Exception as exc:
            logger.debug("Bearer token verification failed in get_incident_reporter: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Invalid or expired Bearer token",
        )

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Unauthorized: Authentication required via X-Device-Token or Bearer Authorization token",
    )


# --- Schemas ---

class IncidentIngestRequest(BaseModel):
    incident_type: str = "canary_breach"  # canary_breach, ransomware_burst, malicious_hash
    severity: str = "CRITICAL"
    title: str
    description: str = ""
    culprit_process_name: Optional[str] = ""
    culprit_pid: Optional[int] = 0
    entropy: Optional[float] = 0.0
    decoy_file: Optional[str] = ""
    is_contained: Optional[bool] = False
    raw_details: Optional[Dict[str, Any]] = None


class WebhookCreateRequest(BaseModel):
    name: str
    target_url: str
    secret_key: Optional[str] = None
    events: Optional[List[str]] = ["*"]


# --- Endpoints ---

@router.post("/incidents", status_code=201)
def report_security_incident(
    request: IncidentIngestRequest,
    reporter: IncidentReporter = Depends(get_incident_reporter),
    db: Session = Depends(get_db),
):
    """Ingests a verified cyber incident from an endpoint or SOC analyst and dispatches signed webhooks."""
    device = reporter.device
    incident = SecurityIncident(
        device_id=device.id if device else None,
        incident_type=request.incident_type,
        severity=request.severity.upper(),
        title=request.title,
        description=request.description,
        culprit_process_name=request.culprit_process_name or "",
        culprit_pid=request.culprit_pid or 0,
        entropy=request.entropy or 0.0,
        decoy_file=request.decoy_file or "",
        raw_details_json=json.dumps(request.raw_details or {}),
        is_contained=bool(request.is_contained),
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)

    # Dispatches real-time signed webhook to configured SecOps integrations
    webhook_event_name = f"threat.{request.incident_type}"
    dispatch_event_to_webhooks(
        event_name=webhook_event_name,
        payload_data={
            "incident_id": incident.id,
            "device_id": incident.device_id,
            "device_hostname": device.hostname if device else "soc-console",
            "title": incident.title,
            "severity": incident.severity,
            "culprit_process": incident.culprit_process_name,
            "culprit_pid": incident.culprit_pid,
            "shannon_entropy": incident.entropy,
            "decoy_file": incident.decoy_file,
            "is_contained": incident.is_contained,
        },
        db=db,
    )

    return {
        "status": "incident_recorded",
        "incident_id": incident.id,
        "severity": incident.severity,
    }


def _scope_incidents_query(query, user: AdminUser, db: Session):
    """Scopes incident queries to the requesting admin's organization."""
    if user.role == "SuperAdmin":
        return query
    org_device_ids = (
        db.query(Device.id)
        .join(Lab, Device.lab_id == Lab.id)
        .join(Site, Lab.site_id == Site.id)
        .filter(Site.org_id == user.org_id)
    )
    return query.filter(SecurityIncident.device_id.in_(org_device_ids))


def _validate_webhook_target_url(target_url: str) -> str:
    """Blocks SSRF targets (loopback, private RFC1918, link-local, metadata, non-HTTP schemes)."""
    parsed = urllib.parse.urlparse(target_url.strip())
    allowed_schemes = ("https",) if settings.ENV == "production" else ("https", "http")
    if parsed.scheme not in allowed_schemes or not parsed.hostname:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Webhook target_url must use {'HTTPS' if settings.ENV == 'production' else 'HTTP/HTTPS'} with a valid host.",
        )

    host = parsed.hostname
    if settings.ENV == "production" or host not in ("localhost", "127.0.0.1", "::1"):
        try:
            addr_info = socket.getaddrinfo(host, parsed.port or (443 if parsed.scheme == "https" else 80))
            for _, _, _, _, sockaddr in addr_info:
                ip = ipaddress.ip_address(sockaddr[0])
                if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved:
                    raise HTTPException(
                        status_code=status.HTTP_400_BAD_REQUEST,
                        detail=f"Webhook target_url resolves to a restricted internal address ({ip}).",
                    )
        except socket.gaierror:
            # Allow unresolved hostnames in isolated dev/test environments only
            if settings.ENV == "production":
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Webhook target_url hostname could not be resolved.",
                )
    return target_url.strip()


@router.get("/incidents")
def list_incidents(
    limit: int = Query(50, ge=1, le=200),
    severity: Optional[str] = Query(None),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_read_db),
):
    """Lists security incidents for the SOC investigation dashboard."""
    query = _scope_incidents_query(
        db.query(SecurityIncident).order_by(SecurityIncident.created_at.desc()),
        user,
        db,
    )
    if severity:
        query = query.filter(SecurityIncident.severity == severity.upper())

    incidents = query.limit(limit).all()
    results = []
    for inc in incidents:
        results.append({
            "id": inc.id,
            "device_id": inc.device_id,
            "incident_type": inc.incident_type,
            "severity": inc.severity,
            "title": inc.title,
            "description": inc.description,
            "culprit_process_name": inc.culprit_process_name,
            "culprit_pid": inc.culprit_pid,
            "entropy": inc.entropy,
            "decoy_file": inc.decoy_file,
            "is_contained": inc.is_contained,
            "created_at": inc.created_at,
        })
    return {"total": len(results), "incidents": results}


# --- SIEM Export Endpoints (CEF, Syslog, Splunk, STIX 2.1) ---

@router.get("/export/cef")
def export_cef_stream(
    limit: int = Query(100, ge=1, le=1000),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_read_db),
):
    """Exports security incidents in ArcSight Common Event Format (CEF) for Splunk / QRadar / Sentinel."""
    incidents = _scope_incidents_query(
        db.query(SecurityIncident).order_by(SecurityIncident.created_at.desc()), user, db
    ).limit(limit).all()
    cef_lines = []

    for inc in incidents:
        dev_host = "unknown"
        dev_ip = "127.0.0.1"
        if inc.device_id:
            dev = db.query(Device).filter(Device.id == inc.device_id).first()
            if dev:
                dev_host = dev.hostname
                dev_ip = dev.ip_address or "127.0.0.1"

        cef_lines.append(format_cef_event(inc, device_hostname=dev_host, ip_address=dev_ip))

    return Response(
        content="\n".join(cef_lines),
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": 'inline; filename="system_revamp_incidents.cef"'},
    )


@router.get("/export/syslog")
def export_syslog_stream(
    limit: int = Query(100, ge=1, le=1000),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_read_db),
):
    """Exports security incidents in RFC-5424 Structured Syslog format."""
    incidents = _scope_incidents_query(
        db.query(SecurityIncident).order_by(SecurityIncident.created_at.desc()), user, db
    ).limit(limit).all()
    syslog_lines = []

    for inc in incidents:
        dev_host = "unknown-endpoint"
        if inc.device_id:
            dev = db.query(Device).filter(Device.id == inc.device_id).first()
            if dev:
                dev_host = dev.hostname
        syslog_lines.append(format_rfc5424_syslog(inc, device_hostname=dev_host))

    return Response(
        content="\n".join(syslog_lines),
        media_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": 'inline; filename="system_revamp_syslog.log"'},
    )


@router.get("/export/splunk")
def export_splunk_hec_batch(
    limit: int = Query(100, ge=1, le=1000),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_read_db),
):
    """Exports incidents formatted as an array of Splunk HEC event envelopes."""
    incidents = _scope_incidents_query(
        db.query(SecurityIncident).order_by(SecurityIncident.created_at.desc()), user, db
    ).limit(limit).all()
    events = []

    for inc in incidents:
        dev_host = "unknown"
        if inc.device_id:
            dev = db.query(Device).filter(Device.id == inc.device_id).first()
            if dev:
                dev_host = dev.hostname
        events.append(format_splunk_hec_event(inc, device_hostname=dev_host))

    return {"count": len(events), "events": events}


@router.get("/export/stix")
def export_stix_bundle(
    limit: int = Query(50, ge=1, le=500),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_read_db),
):
    """Exports an OASIS STIX 2.1 Threat Intelligence Bundle for CISA / MISP threat sharing."""
    incidents = _scope_incidents_query(
        db.query(SecurityIncident).order_by(SecurityIncident.created_at.desc()), user, db
    ).limit(limit).all()
    reputations = db.query(ThreatReputation).all()

    stix_bundle = export_incidents_to_stix_bundle(incidents, reputations)
    return stix_bundle


# --- Webhook Management Endpoints ---

@router.get("/webhooks")
def list_webhooks(
    user: AdminUser = Depends(require_role(["SuperAdmin", "OrgAdmin"])),
    db: Session = Depends(get_db),
):
    """Lists configured SecOps webhook subscriptions."""
    q = db.query(WebhookSubscription)
    if user.role != "SuperAdmin":
        q = q.filter(WebhookSubscription.org_id == user.org_id)
    subs = q.all()
    return [
        {
            "id": s.id,
            "name": s.name,
            "target_url": s.target_url,
            "events": json.loads(s.events_json),
            "is_active": s.is_active,
            "created_at": s.created_at,
        }
        for s in subs
    ]


@router.post("/webhooks", status_code=201)
def create_webhook(
    request: WebhookCreateRequest,
    user: AdminUser = Depends(require_role(["SuperAdmin", "OrgAdmin"])),
    db: Session = Depends(get_db),
):
    """Registers a new HMAC-signed webhook subscription."""
    safe_url = _validate_webhook_target_url(request.target_url)
    org = db.query(Organization).first()
    secret = request.secret_key or f"whsec_{secrets.token_hex(24)}"

    sub = WebhookSubscription(
        org_id=user.org_id or (org.id if org else "default_org"),
        name=request.name,
        target_url=safe_url,
        secret_key=secret,
        events_json=json.dumps(request.events or ["*"]),
        is_active=True,
    )
    db.add(sub)
    db.commit()

    return {
        "id": sub.id,
        "name": sub.name,
        "target_url": sub.target_url,
        "secret_key": sub.secret_key,
        "events": request.events,
        "is_active": sub.is_active,
    }


@router.delete("/webhooks/{webhook_id}", status_code=204)
def delete_webhook(
    webhook_id: str,
    user: AdminUser = Depends(require_role(["SuperAdmin", "OrgAdmin"])),
    db: Session = Depends(get_db),
):
    """Removes a webhook subscription."""
    sub = db.query(WebhookSubscription).filter(WebhookSubscription.id == webhook_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Webhook not found")
    if user.role != "SuperAdmin" and sub.org_id != user.org_id:
        raise HTTPException(status_code=403, detail="Access denied: Webhook belongs to another organization")
    db.delete(sub)
    db.commit()
    return None


@router.post("/webhooks/{webhook_id}/test")
def test_webhook_connection(
    webhook_id: str,
    user: AdminUser = Depends(require_role(["SuperAdmin", "OrgAdmin"])),
    db: Session = Depends(get_db),
):
    """Sends a signed test ping event to verify receiver signature verification."""
    sub = db.query(WebhookSubscription).filter(WebhookSubscription.id == webhook_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Webhook not found")
    if user.role != "SuperAdmin" and sub.org_id != user.org_id:
        raise HTTPException(status_code=403, detail="Access denied: Webhook belongs to another organization")

    _validate_webhook_target_url(sub.target_url)
    success, message = send_test_ping(sub)
    return {
        "success": success,
        "message": message,
    }
