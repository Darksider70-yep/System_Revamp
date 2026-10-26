import asyncio
import datetime
import json
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.models.models import Device, DeviceSoftware, AdminUser
from server.app.auth.rbac import get_current_admin, issue_ticket_token, consume_ticket_token
from server.app.services.exposure_engine import check_app_vulnerabilities, seed_vulnerability_catalog

router = APIRouter(prefix="/api/v2/exposure", tags=["Exposure Assessment"])


@router.post("/token")
@router.post("/ticket")
def generate_exposure_ticket(
    device_id: str = Query(...),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    if user.role != "SuperAdmin":
        dev_org_id = device.lab.site.org_id if (device.lab and device.lab.site) else None
        if dev_org_id and dev_org_id != user.org_id:
            raise HTTPException(status_code=403, detail="Access denied: Device belongs to another organization")

    ticket = issue_ticket_token(device_id, ttl_seconds=30)
    return {"ticket": ticket, "expires_in": 30}


@router.get("/stream/{device_id}")
async def stream_exposure_assessment(
    device_id: str,
    ticket: str = Query(...),
    db: Session = Depends(get_db),
):
    # Verify and burn ticket token
    validated_dev_id = consume_ticket_token(ticket)
    if not validated_dev_id or validated_dev_id != device_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired ticket token",
        )

    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    software_list = db.query(DeviceSoftware).filter(DeviceSoftware.device_id == device_id).all()

    async def event_generator():
        yield f"data: {json.dumps({'step': 1, 'progress': 10, 'level': 'INFO', 'message': f'Starting Exposure Assessment on {device.hostname}...' })}\n\n"
        await asyncio.sleep(0.3)

        yield f"data: {json.dumps({'step': 2, 'progress': 30, 'level': 'INFO', 'message': f'Analyzing {len(software_list)} installed packages against OSV.dev & National Vulnerability Database (NVD)...' })}\n\n"
        await asyncio.sleep(0.4)

        total_cves = []
        for sw in software_list:
            cves = check_app_vulnerabilities(sw.app_name, sw.version, db)
            for cve in cves:
                total_cves.append(cve)
                cve_id = cve["cve_id"]
                cvss = cve["cvss_score"]
                fix = cve.get("fixed_in_version") or "Latest Patch"
                cve_src = cve.get("source", "osv.dev")
                msg = f"Identified {cve_id} in {sw.app_name} v{sw.version} (CVSS {cvss}) via {cve_src} - Fixed in {fix}"
                payload_json = json.dumps({"step": 3, "progress": 60, "level": "WARN", "message": msg, "source": cve_src, "cve_id": cve_id})
                yield f"data: {payload_json}\n\n"
                await asyncio.sleep(0.3)

        yield f"data: {json.dumps({'step': 4, 'progress': 90, 'level': 'INFO', 'message': 'Synthesizing exploit mitigation and remediation guidance...' })}\n\n"
        await asyncio.sleep(0.3)

        summary_data = {
            "device_id": device_id,
            "hostname": device.hostname,
            "total_packages_audited": len(software_list),
            "vulnerabilities_found": total_cves,
            "sources": ["osv.dev", "nvd.nist.gov"],
            "fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
            "status": "Assessment Complete",
        }

        yield f"event: summary\ndata: {json.dumps(summary_data, default=str)}\n\n"
        yield f"event: end\ndata: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.get("/assessment/{device_id}")
def get_device_vulnerability_assessment(
    device_id: str,
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """
    Synchronous enterprise vulnerability and security posture assessment for a workstation.
    Audits installed packages against OSV.dev and NVD vulnerability databases, checks Authenticode
    signatures, and maps risk distribution.
    """
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        raise HTTPException(status_code=404, detail="Device not found")

    if user.role != "SuperAdmin":
        dev_org_id = device.lab.site.org_id if (device.lab and device.lab.site) else None
        if dev_org_id and dev_org_id != user.org_id:
            raise HTTPException(status_code=403, detail="Access denied: Device belongs to another organization")

    software_list = db.query(DeviceSoftware).filter(DeviceSoftware.device_id == device_id).all()

    total_cves = []
    risk_summary = {"Critical": 0, "High": 0, "Medium": 0, "Low": 0, "Unknown": 0}
    signature_summary = {"Valid": 0, "Unsigned": 0, "HashMismatch": 0, "NotTrusted": 0}

    for sw in software_list:
        # Tally signature status
        sig_stat = sw.signature_status or "Unsigned"
        signature_summary[sig_stat] = signature_summary.get(sig_stat, 0) + 1

        # Tally risk level
        r_level = sw.risk_level or "Unknown"
        risk_summary[r_level] = risk_summary.get(r_level, 0) + 1

        cves = check_app_vulnerabilities(sw.app_name, sw.version, db)
        for cve in cves:
            total_cves.append({
                "app_name": sw.app_name,
                "installed_version": sw.version,
                "cve_id": cve.get("cve_id"),
                "cvss_score": cve.get("cvss_score"),
                "severity": cve.get("severity"),
                "fixed_in_version": cve.get("fixed_in_version"),
                "summary": cve.get("summary"),
                "source": cve.get("source", "osv.dev"),
            })

    # Overall compliance status calculation
    if any(c["severity"] in ("CRITICAL", "HIGH") for c in total_cves):
        posture_status = "Vulnerable"
    elif total_cves or signature_summary.get("HashMismatch", 0) > 0:
        posture_status = "Warning"
    else:
        posture_status = "Compliant"

    return {
        "device_id": device.id,
        "hostname": device.hostname,
        "ip_address": device.ip_address,
        "lab_name": device.lab.name if device.lab else "",
        "site_name": device.lab.site.name if device.lab and device.lab.site else "",
        "packages_audited": len(software_list),
        "vulnerabilities_count": len(total_cves),
        "vulnerabilities": total_cves,
        "risk_breakdown": risk_summary,
        "signature_breakdown": signature_summary,
        "posture_status": posture_status,
        "assessment_timestamp": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }
