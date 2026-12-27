import datetime
import hashlib
import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from server.app.core.config import settings
from server.app.core.database import get_db
from server.app.models.models import (
    EnrollmentToken,
    Device,
    Lab,
    ScanSnapshot,
    DeviceSoftware,
    DeviceDriver,
    DeviceLog,
    Command,
    ThreatReputation,
    AuditLog,
)
from server.app.schemas.schemas import (
    AgentEnrollRequest,
    AgentEnrollResponse,
    AgentHeartbeatRequest,
    TelemetryReport,
    TelemetryIngestResponse,
    DeviceLogBatchRequest,
    DeviceLogIngestResponse,
    CommandPollItem,
    CommandResultSubmit,
)
from server.app.auth.device_auth import generate_device_token, derive_device_signing_key, sign_command
from server.app.auth.rbac import verify_device_token
from server.app.services.risk_engine import evaluate_software_risk
from server.app.services.presence_cache import record_heartbeat, is_device_online
from server.app.services.telemetry_bus import publish_telemetry_event, _redis_bus

router = APIRouter(prefix="/api/v2/agent", tags=["Agent Communication"])


@router.post("/enroll", response_model=AgentEnrollResponse)
def enroll_agent(request: AgentEnrollRequest, db: Session = Depends(get_db)):
    token_hash = hashlib.sha256(request.enrollment_token.encode("utf-8")).hexdigest()
    enroll_token = db.query(EnrollmentToken).filter(
        EnrollmentToken.token_hash == token_hash,
        EnrollmentToken.is_revoked == False,
    ).first()

    if not enroll_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or revoked enrollment token",
        )

    expires_at = enroll_token.expires_at.replace(tzinfo=datetime.timezone.utc) if enroll_token.expires_at.tzinfo is None else enroll_token.expires_at
    if datetime.datetime.now(datetime.timezone.utc) > expires_at:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Enrollment token has expired",
        )

    if enroll_token.used_count >= enroll_token.max_uses:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Enrollment token maximum usage limit reached",
        )

    # Determine default lab if none specified
    target_lab_id = enroll_token.lab_id
    if not target_lab_id:
        default_lab = db.query(Lab).join(Lab.site).filter(Lab.site.has(org_id=enroll_token.org_id)).first()
        if default_lab:
            target_lab_id = default_lab.id

    # Check for existing device with same hostname to prevent duplicates on re-enrollment
    existing_device = db.query(Device).filter(
        Device.hostname == request.hostname,
        Device.lab_id == target_lab_id,
    ).first()

    if existing_device:
        device = existing_device
        device.os_name = request.os_name
        device.os_version = request.os_version
        device.os_build = request.os_build or ""
        device.ip_address = request.ip_address or device.ip_address
        device.mac_address = request.mac_address or device.mac_address
        device.agent_version = request.agent_version
        if request.device_public_key:
            device.device_public_key = request.device_public_key
        device.tpm_attested = bool(request.tpm_attested)
        device.is_enrolled = True
        device.is_online = True
    else:
        device = Device(
            lab_id=target_lab_id,
            hostname=request.hostname,
            os_name=request.os_name,
            os_version=request.os_version,
            os_build=request.os_build or "",
            ip_address=request.ip_address or "",
            mac_address=request.mac_address or "",
            agent_version=request.agent_version,
            device_public_key=request.device_public_key,
            tpm_attested=bool(request.tpm_attested),
            is_enrolled=True,
            is_online=True,
            device_token_hash="temporary",
        )
        db.add(device)
        db.flush()  # Generate device.id

    # Generate device token
    raw_token, dev_token_hash = generate_device_token(device.id)
    device.device_token_hash = dev_token_hash

    # Increment token usage
    enroll_token.used_count += 1

    # Audit log
    db.add(
        AuditLog(
            org_id=enroll_token.org_id,
            user_id="agent_installer",
            action="agent_enrolled",
            target_type="device",
            target_id=device.id,
            details_json=json.dumps({"hostname": request.hostname, "os": request.os_name, "token_id": enroll_token.id}),
        )
    )
    db.commit()

    return AgentEnrollResponse(
        device_id=device.id,
        device_token=raw_token,
        command_signing_key=derive_device_signing_key(device.id),
        org_id=enroll_token.org_id,
        lab_id=target_lab_id,
        poll_interval_seconds=300,
        server_time=datetime.datetime.now(datetime.timezone.utc),
    )


@router.post("/heartbeat")
def agent_heartbeat(
    request: AgentHeartbeatRequest,
    device: Device = Depends(verify_device_token),
    db: Session = Depends(get_db),
):
    if device.id != request.device_id:
        raise HTTPException(status_code=403, detail="Device ID mismatch with token")

    record_heartbeat(
        device_id=device.id,
        ip_address=request.ip_address,
        uptime_seconds=request.uptime_seconds,
        disk_free_gb=request.disk_free_gb,
    )

    device.is_online = True
    device.last_heartbeat = datetime.datetime.now(datetime.timezone.utc)
    if request.ip_address:
        device.ip_address = request.ip_address
    if request.uptime_seconds:
        device.uptime_seconds = request.uptime_seconds
    if request.disk_free_gb is not None:
        device.disk_free_gb = request.disk_free_gb

    db.commit()
    return {"status": "ok", "timestamp": datetime.datetime.now(datetime.timezone.utc)}


@router.post("/telemetry", response_model=TelemetryIngestResponse)
def ingest_telemetry(
    report: TelemetryReport,
    device: Device = Depends(verify_device_token),
    db: Session = Depends(get_db),
):
    if device.id != report.device_id:
        raise HTTPException(status_code=403, detail="Device ID mismatch with token")

    # High-throughput asynchronous streaming bus route when distributed Redis is active
    if settings.TELEMETRY_ASYNC_INGESTION and _redis_bus is not None:
        try:
            event_id = publish_telemetry_event(device.id, report.model_dump())
            return TelemetryIngestResponse(
                success=True,
                processed_software=len(report.software),
                processed_drivers=len(report.drivers),
                critical_risks=0,
                message=f"Telemetry enqueued for asynchronous processing (event_id={event_id}).",
            )
        except Exception:
            # Fall through cleanly to synchronous database ingestion
            pass

    device.is_online = True
    device.last_heartbeat = datetime.datetime.now(datetime.timezone.utc)

    # Update system metrics if present
    if report.system_metrics:
        device.cpu_model = report.system_metrics.cpu_model or device.cpu_model
        device.cpu_cores = report.system_metrics.cpu_cores or device.cpu_cores
        device.ram_total_gb = report.system_metrics.ram_total_gb or device.ram_total_gb
        device.disk_total_gb = report.system_metrics.disk_total_gb or device.disk_total_gb
        device.disk_free_gb = report.system_metrics.disk_free_gb or device.disk_free_gb
        device.uptime_seconds = report.system_metrics.uptime_seconds or device.uptime_seconds

    # Clear existing software & drivers for full snapshot replacement (idempotent)
    db.query(DeviceSoftware).filter(DeviceSoftware.device_id == device.id).delete()
    db.query(DeviceDriver).filter(DeviceDriver.device_id == device.id).delete()

    critical_risks_count = 0
    now = datetime.datetime.now(datetime.timezone.utc)

    # Pre-seed threat reputations table for unknown hashes in a single batched query
    candidate_hashes = {sw.binary_sha256 for sw in report.software if sw.binary_sha256}
    if candidate_hashes:
        existing_hashes = {
            row[0]
            for row in db.query(ThreatReputation.sha256)
            .filter(ThreatReputation.sha256.in_(candidate_hashes))
            .all()
        }
        new_hashes = candidate_hashes - existing_hashes
        if new_hashes:
            db.add_all([
                ThreatReputation(
                    sha256=h,
                    vt_status="Unknown",
                    source="virustotal",
                    is_stale=False,
                    last_checked_at=now,
                )
                for h in new_hashes
            ])

    # Ingest and classify software in batch
    software_to_add = []
    for sw in report.software:
        avail_ver = getattr(sw, "available_version", None)
        is_pkg_managed = bool(getattr(sw, "is_package_managed", False) or sw.winget_id)
        latest_ver, risk_level, ver_source, ver_fetched_at, is_stale = evaluate_software_risk(
            sw.name, sw.version, db, available_version=avail_ver
        )
        if risk_level == "Critical":
            critical_risks_count += 1

        software_to_add.append(
            DeviceSoftware(
                device_id=device.id,
                app_name=sw.name,
                version=sw.version,
                publisher=sw.publisher or "",
                install_path=sw.install_path or "",
                binary_sha256=sw.binary_sha256,
                signature_status=sw.signature_status or "Unsigned",
                signer_name=sw.signer_name or "",
                risk_level=risk_level,
                latest_version=latest_ver,
                winget_id=sw.winget_id,
                is_package_managed=is_pkg_managed,
                version_source=ver_source,
                version_fetched_at=ver_fetched_at,
                is_stale=is_stale,
                last_scanned_at=now,
            )
        )
    if software_to_add:
        db.add_all(software_to_add)

    # Ingest drivers in batch
    driver_issues_count = 0
    drivers_to_add = []
    for drv in report.drivers:
        if drv.error_code > 0 or drv.status in ["Missing", "Disabled", "Error"]:
            driver_issues_count += 1

        drivers_to_add.append(
            DeviceDriver(
                device_id=device.id,
                device_name=drv.device_name,
                device_id_pnp=drv.device_id_pnp or "",
                device_class_guid=getattr(drv, "device_class_guid", "") or "",
                error_code=drv.error_code,
                reason=drv.reason or "",
                impact=drv.impact or "Low",
                risk_score=drv.risk_score or 0,
                status=drv.status or "Installed",
                manufacturer=drv.manufacturer or "Unknown",
                is_disabled=drv.is_disabled or False,
                source="pnp_entity",
                is_stale=False,
                last_scanned_at=now,
            )
        )
    if drivers_to_add:
        db.add_all(drivers_to_add)

    # Record Scan Snapshot
    snapshot = ScanSnapshot(
        device_id=device.id,
        snapshot_type=report.snapshot_type,
        software_count=len(report.software),
        driver_issues_count=driver_issues_count,
        critical_risks_count=critical_risks_count,
        system_metrics_json=json.dumps(report.system_metrics.model_dump() if report.system_metrics else {}),
        created_at=now,
    )
    db.add(snapshot)
    db.commit()

    return TelemetryIngestResponse(
        success=True,
        processed_software=len(report.software),
        processed_drivers=len(report.drivers),
        critical_risks=critical_risks_count,
        message=f"Telemetry ingested successfully. Snapshot created.",
    )


@router.get("/commands", response_model=List[CommandPollItem])
def poll_commands(
    device: Device = Depends(verify_device_token),
    db: Session = Depends(get_db),
):
    # Find approved / pending commands targeted at this device, its lab, or its org
    now = datetime.datetime.now(datetime.timezone.utc)
    commands = db.query(Command).filter(
        Command.status == "approved",
        (
            (Command.target_type == "device") & (Command.target_id == device.id)
            | (Command.target_type == "lab") & (Command.target_id == device.lab_id)
            | (Command.target_type == "fleet")
        )
    ).all()

    items = []
    for cmd in commands:
        params_dict = json.loads(cmd.params_json) if cmd.params_json else {}
        params_str = json.dumps(params_dict, sort_keys=True)
        sig = sign_command(cmd.id, cmd.command_type, params_str, device_id=device.id)
        cmd_nonce = hashlib.sha256(f"{cmd.id}:{now.timestamp()}".encode()).hexdigest()[:16]
        expires_at_val = (now + datetime.timedelta(minutes=10)).timestamp()

        items.append(
            CommandPollItem(
                id=cmd.id,
                command_type=cmd.command_type,
                params=params_dict,
                signature=sig,
                dry_run=cmd.dry_run,
                nonce=cmd_nonce,
                expires_at=expires_at_val,
            )
        )
        cmd.status = "dispatched"
        cmd.dispatched_at = now

    db.commit()
    return items


@router.post("/commands/result")
def submit_command_result(
    submission: CommandResultSubmit,
    device: Device = Depends(verify_device_token),
    db: Session = Depends(get_db),
):
    cmd = db.query(Command).filter(Command.id == submission.command_id).first()
    if not cmd:
        raise HTTPException(status_code=404, detail="Command not found")

    # Enforce target ownership so one endpoint cannot overwrite another's command result
    if cmd.target_type == "device" and cmd.target_id != device.id:
        raise HTTPException(status_code=403, detail="Access denied: command not targeted at this device")
    if cmd.target_type == "lab" and cmd.target_id != device.lab_id:
        raise HTTPException(status_code=403, detail="Access denied: command not targeted at this device's lab")
    dev_org_id = device.lab.site.org_id if (device.lab and device.lab.site) else None
    if dev_org_id and cmd.org_id != dev_org_id and cmd.target_type != "fleet":
        raise HTTPException(status_code=403, detail="Access denied: command belongs to another organization")

    cmd.status = submission.status
    cmd.completed_at = datetime.datetime.now(datetime.timezone.utc)
    cmd.result_json = json.dumps({
        "device_id": device.id,
        "hostname": device.hostname,
        "status": submission.status,
        "result": submission.result,
        "execution_log": submission.execution_log,
    })

    # Log to audit log
    db.add(
        AuditLog(
            org_id=cmd.org_id,
            user_id="agent",
            action=f"command_{submission.status}",
            target_type="command",
            target_id=cmd.id,
            details_json=json.dumps({"command_type": cmd.command_type, "device": device.hostname}),
        )
    )
    db.commit()

    return {"message": "Command result recorded"}


@router.post("/logs", response_model=DeviceLogIngestResponse)
def ingest_device_logs(
    batch: DeviceLogBatchRequest,
    device: Device = Depends(verify_device_token),
    db: Session = Depends(get_db),
):
    """Ingests secret-redacted endpoint logs (agent, Canary Guard, OS events)."""
    if batch.device_id and device.id != batch.device_id:
        raise HTTPException(status_code=403, detail="Device ID mismatch with token")

    org_id = device.lab.site.org_id if (device.lab and device.lab.site) else None
    now = datetime.datetime.now(datetime.timezone.utc)
    max_batch = max(1, settings.MAX_LOG_BATCH_SIZE)
    allowed_levels = {"DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"}
    rows = []

    for entry in batch.entries[:max_batch]:
        level = (entry.level or "INFO").upper()
        if level not in allowed_levels:
            level = "INFO"

        log_ts = now
        if entry.timestamp:
            try:
                parsed = datetime.datetime.fromisoformat(entry.timestamp.replace("Z", "+00:00"))
                log_ts = parsed if parsed.tzinfo else parsed.replace(tzinfo=datetime.timezone.utc)
            except (ValueError, TypeError):
                log_ts = now

        msg = (entry.message or "").strip()[:2000]
        if not msg:
            continue

        rows.append(
            DeviceLog(
                org_id=org_id,
                device_id=device.id,
                source=(entry.source or "agent")[:64],
                level=level,
                message=msg,
                metadata_json=json.dumps(entry.metadata or {}),
                log_timestamp=log_ts,
                ingested_at=now,
            )
        )

    if rows:
        db.add_all(rows)
        db.commit()

    return DeviceLogIngestResponse(
        success=True,
        ingested_count=len(rows),
        message=f"Ingested {len(rows)} log entries.",
    )
