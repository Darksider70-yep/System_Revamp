import datetime
import json
import logging
import queue
import secrets
import time
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session

from server.app.core.config import settings
from server.app.models.models import Device, DeviceSoftware, DeviceDriver, ScanSnapshot
from server.app.services.risk_engine import evaluate_software_risk
from server.app.services.presence_cache import record_heartbeat

logger = logging.getLogger("system_revamp.telemetry_bus")

# In-memory event queue for local/hybrid operation
_MEMORY_STREAM = queue.Queue(maxsize=10000)

_redis_bus = None
if settings.REDIS_URL:
    try:
        import redis
        _redis_bus = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
        _redis_bus.ping()
        logger.info("TelemetryBus connected to Redis Streams.")
    except Exception as e:
        logger.warning("TelemetryBus Redis unavailable (%s), using local in-memory stream.", e)
        _redis_bus = None


def publish_telemetry_event(device_id: str, report_data: Dict[str, Any]) -> str:
    """Enqueues an incoming telemetry snapshot into the high-throughput streaming bus.
    Returns an event tracking ID in <5ms without blocking the client."""
    event_id = f"sr_evt_{secrets.token_hex(16)}"
    envelope = {
        "event_id": event_id,
        "device_id": device_id,
        "enqueued_at": time.time(),
        "payload": report_data,
    }

    # Record instant presence update
    sys_metrics = report_data.get("system_metrics") or {}
    record_heartbeat(
        device_id=device_id,
        ip_address=sys_metrics.get("ip_address"),
        uptime_seconds=sys_metrics.get("uptime_seconds"),
        disk_free_gb=sys_metrics.get("disk_free_gb"),
    )

    if _redis_bus:
        try:
            _redis_bus.xadd(
                "sr:stream:telemetry",
                {"event_id": event_id, "data": json.dumps(envelope)},
                maxlen=50000,
            )
            return event_id
        except Exception as e:
            logger.error("Redis stream xadd failed: %s", e)

    try:
        _MEMORY_STREAM.put_nowait(envelope)
    except queue.Full:
        logger.warning("Local memory stream is full, dropping oldest event.")
        try:
            _MEMORY_STREAM.get_nowait()
            _MEMORY_STREAM.put_nowait(envelope)
        except (queue.Empty, queue.Full) as exc:
            logger.debug("Memory stream eviction retry notice: %s", exc)

    return event_id


def process_telemetry_event(device_id: str, report_data: Dict[str, Any], db: Session) -> Dict[str, Any]:
    """Processes a single telemetry snapshot: updates hardware drivers, calculates
    software SemVer drift, and creates a versioned ScanSnapshot record."""
    device = db.query(Device).filter(Device.id == device_id).first()
    if not device:
        logger.warning("Device %s not found during telemetry processing.", device_id)
        return {"status": "device_not_found", "software_ingested": 0, "critical_risks": 0}

    now = datetime.datetime.now(datetime.timezone.utc)
    device.is_online = True
    device.last_heartbeat = now

    # 1. Update hardware specs
    sys_metrics = report_data.get("system_metrics") or {}
    if sys_metrics:
        device.cpu_model = sys_metrics.get("cpu_model") or device.cpu_model
        device.cpu_cores = sys_metrics.get("cpu_cores") or device.cpu_cores
        device.ram_total_gb = sys_metrics.get("ram_total_gb") or device.ram_total_gb
        device.disk_total_gb = sys_metrics.get("disk_total_gb") or device.disk_total_gb
        device.disk_free_gb = sys_metrics.get("disk_free_gb") or device.disk_free_gb
        device.uptime_seconds = sys_metrics.get("uptime_seconds") or device.uptime_seconds

    # 2. Bulk remove prior snapshot records
    db.query(DeviceSoftware).filter(DeviceSoftware.device_id == device.id).delete()
    db.query(DeviceDriver).filter(DeviceDriver.device_id == device.id).delete()

    critical_risks_count = 0
    software_list = report_data.get("software", [])

    for sw in software_list:
        sw_name = sw.get("name") if isinstance(sw, dict) else getattr(sw, "name", "")
        sw_ver = sw.get("version") if isinstance(sw, dict) else getattr(sw, "version", "")
        avail_ver = sw.get("available_version") if isinstance(sw, dict) else getattr(sw, "available_version", None)

        latest_ver, risk_level, ver_source, ver_fetched_at, is_stale = evaluate_software_risk(
            sw_name, sw_ver, db, available_version=avail_ver
        )
        if risk_level == "Critical":
            critical_risks_count += 1

        wid = sw.get("winget_id") if isinstance(sw, dict) else getattr(sw, "winget_id", None)
        is_pkg_managed = bool(sw.get("is_package_managed", False) if isinstance(sw, dict) else getattr(sw, "is_package_managed", False) or wid)
        db.add(
            DeviceSoftware(
                device_id=device.id,
                app_name=sw_name,
                version=sw_ver,
                publisher=sw.get("publisher", "") if isinstance(sw, dict) else getattr(sw, "publisher", ""),
                install_path=sw.get("install_path", "") if isinstance(sw, dict) else getattr(sw, "install_path", ""),
                binary_sha256=sw.get("binary_sha256") if isinstance(sw, dict) else getattr(sw, "binary_sha256", None),
                signature_status=sw.get("signature_status", "Unsigned") if isinstance(sw, dict) else getattr(sw, "signature_status", "Unsigned"),
                signer_name=sw.get("signer_name", "") if isinstance(sw, dict) else getattr(sw, "signer_name", ""),
                risk_level=risk_level,
                latest_version=latest_ver,
                winget_id=wid,
                is_package_managed=is_pkg_managed,
                version_source=ver_source,
                version_fetched_at=ver_fetched_at,
                is_stale=is_stale,
            )
        )

    # 3. Ingest drivers
    driver_issues_count = 0
    drivers_list = report_data.get("drivers", [])
    for d in drivers_list:
        d_name = d.get("device_name") if isinstance(d, dict) else getattr(d, "device_name", "")
        err_code = d.get("error_code", 0) if isinstance(d, dict) else getattr(d, "error_code", 0)
        drv_status = d.get("status", "Installed") if isinstance(d, dict) else getattr(d, "status", "Installed")
        is_dis = bool(d.get("is_disabled", False) if isinstance(d, dict) else getattr(d, "is_disabled", False))

        if err_code > 0 or drv_status in ["Missing", "Disabled", "Error"] or is_dis:
            driver_issues_count += 1

        db.add(
            DeviceDriver(
                device_id=device.id,
                device_name=d_name,
                device_id_pnp=d.get("device_id_pnp", "") if isinstance(d, dict) else getattr(d, "device_id_pnp", ""),
                device_class_guid=d.get("device_class_guid", "") if isinstance(d, dict) else getattr(d, "device_class_guid", ""),
                error_code=err_code,
                reason=d.get("reason", "") if isinstance(d, dict) else getattr(d, "reason", ""),
                impact=d.get("impact", "Low") if isinstance(d, dict) else getattr(d, "impact", "Low"),
                risk_score=d.get("risk_score", 0) if isinstance(d, dict) else getattr(d, "risk_score", 0),
                status=drv_status,
                manufacturer=d.get("manufacturer", "Unknown") if isinstance(d, dict) else getattr(d, "manufacturer", "Unknown"),
                is_disabled=is_dis,
                source="pnp_entity",
                is_stale=False,
                last_scanned_at=now,
            )
        )


    # 4. Save historical ScanSnapshot
    db.add(
        ScanSnapshot(
            device_id=device.id,
            snapshot_type=report_data.get("snapshot_type", "full"),
            software_count=len(software_list),
            driver_issues_count=driver_issues_count,
            critical_risks_count=critical_risks_count,
            system_metrics_json=json.dumps(sys_metrics),
        )
    )

    db.commit()
    return {
        "status": "success",
        "software_ingested": len(software_list),
        "drivers_ingested": len(drivers_list),
        "critical_risks": critical_risks_count,
    }


def drain_telemetry_queue(db: Session, max_events: int = 20) -> int:
    """Worker task: drains enqueued events from Redis Streams (when active) and local memory queue."""
    drained = 0

    if _redis_bus:
        try:
            entries = _redis_bus.xread({"sr:stream:telemetry": "0-0"}, count=max_events, block=0)
            for _stream_name, messages in entries or []:
                for msg_id, fields in messages:
                    try:
                        envelope = json.loads(fields.get("data", "{}"))
                        if envelope.get("device_id") and envelope.get("payload"):
                            process_telemetry_event(envelope["device_id"], envelope["payload"], db)
                        _redis_bus.xdel("sr:stream:telemetry", msg_id)
                        drained += 1
                    except Exception as e:
                        logger.error("Error processing Redis telemetry event %s: %s", msg_id, e)
        except Exception as e:
            logger.error("Redis stream drain error (falling back to memory queue): %s", e)

    while drained < max_events and not _MEMORY_STREAM.empty():
        try:
            envelope = _MEMORY_STREAM.get_nowait()
            process_telemetry_event(envelope["device_id"], envelope["payload"], db)
            _MEMORY_STREAM.task_done()
            drained += 1
        except queue.Empty:
            break
        except Exception as e:
            logger.error("Error draining telemetry queue event: %s", e)

    return drained
