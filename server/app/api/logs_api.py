import csv
import datetime
import io
import json
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session

from server.app.auth.rbac import get_current_admin, require_role
from server.app.core.config import settings
from server.app.core.database import get_db
from server.app.models.models import AdminUser, Device, DeviceLog

router = APIRouter(prefix="/api/v2/admin/logs", tags=["Centralized Log Collection"])


def _apply_log_filters(
    query,
    user: AdminUser,
    device_id: Optional[str] = None,
    source: Optional[str] = None,
    level: Optional[str] = None,
    search: Optional[str] = None,
    since_hours: Optional[int] = None,
):
    if user.role != "SuperAdmin":
        query = query.filter(DeviceLog.org_id == user.org_id)
    if device_id:
        query = query.filter(DeviceLog.device_id == device_id)
    if source:
        query = query.filter(DeviceLog.source == source)
    if level:
        query = query.filter(DeviceLog.level == level.upper())
    if search:
        query = query.filter(DeviceLog.message.ilike(f"%{search}%"))
    if since_hours and since_hours > 0:
        cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=since_hours)
        query = query.filter(DeviceLog.log_timestamp >= cutoff)
    return query


@router.get("")
def list_device_logs(
    device_id: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    since_hours: Optional[int] = Query(None, ge=1, le=24 * 365),
    limit: int = Query(100, ge=1, le=1000),
    offset: int = Query(0, ge=0),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Returns centralized endpoint logs with RBAC org scoping and filtering."""
    query = _apply_log_filters(
        db.query(DeviceLog), user, device_id, source, level, search, since_hours
    )
    total = query.count()
    rows = query.order_by(DeviceLog.log_timestamp.desc()).offset(offset).limit(limit).all()

    device_ids = {r.device_id for r in rows}
    host_map = {}
    if device_ids:
        host_map = {
            d.id: d.hostname
            for d in db.query(Device.id, Device.hostname).filter(Device.id.in_(device_ids)).all()
        }

    return {
        "total": total,
        "limit": limit,
        "offset": offset,
        "items": [
            {
                "id": r.id,
                "device_id": r.device_id,
                "hostname": host_map.get(r.device_id, ""),
                "source": r.source,
                "level": r.level,
                "message": r.message,
                "metadata": json.loads(r.metadata_json) if r.metadata_json else {},
                "log_timestamp": r.log_timestamp.isoformat() if r.log_timestamp else None,
                "ingested_at": r.ingested_at.isoformat() if r.ingested_at else None,
            }
            for r in rows
        ],
    }


@router.get("/summary")
def get_logs_summary(
    since_hours: int = Query(24, ge=1, le=24 * 90),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Aggregates log counts by severity level and source for deployment monitoring."""
    base_q = _apply_log_filters(db.query(DeviceLog), user, since_hours=since_hours)
    by_level = dict(
        base_q.with_entities(DeviceLog.level, func.count(DeviceLog.id))
        .group_by(DeviceLog.level)
        .all()
    )
    by_source = dict(
        base_q.with_entities(DeviceLog.source, func.count(DeviceLog.id))
        .group_by(DeviceLog.source)
        .all()
    )
    latest = base_q.with_entities(func.max(DeviceLog.ingested_at)).scalar()
    return {
        "window_hours": since_hours,
        "total_logs": sum(by_level.values()),
        "by_level": by_level,
        "by_source": by_source,
        "latest_ingested_at": latest.isoformat() if latest else None,
        "retention_days": settings.LOG_RETENTION_DAYS,
    }


def _csv_safe(value: str) -> str:
    """Neutralizes CSV formula injection (Excel/Calc) for untrusted log text."""
    s = str(value or "")
    if s and s[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + s
    return s


@router.get("/export")
def export_device_logs(
    format: str = Query("jsonl", pattern="^(jsonl|csv)$"),
    device_id: Optional[str] = Query(None),
    source: Optional[str] = Query(None),
    level: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    since_hours: Optional[int] = Query(None, ge=1, le=24 * 365),
    limit: int = Query(2000, ge=1, le=10000),
    user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
):
    """Exports filtered endpoint logs as JSONL or CSV for SIEM ingestion or support."""
    query = _apply_log_filters(
        db.query(DeviceLog), user, device_id, source, level, search, since_hours
    )
    rows = query.order_by(DeviceLog.log_timestamp.desc()).limit(limit).all()

    if format == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["log_timestamp", "device_id", "source", "level", "message"])
        for r in rows:
            writer.writerow([
                r.log_timestamp.isoformat() if r.log_timestamp else "",
                _csv_safe(r.device_id),
                _csv_safe(r.source),
                _csv_safe(r.level),
                _csv_safe(r.message),
            ])
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=system_revamp_logs.csv"},
        )

    lines = [
        json.dumps({
            "id": r.id,
            "device_id": r.device_id,
            "source": r.source,
            "level": r.level,
            "message": r.message,
            "metadata": json.loads(r.metadata_json) if r.metadata_json else {},
            "log_timestamp": r.log_timestamp.isoformat() if r.log_timestamp else None,
        })
        for r in rows
    ]
    return StreamingResponse(
        iter(["\n".join(lines) + ("\n" if lines else "")]),
        media_type="application/x-ndjson",
        headers={"Content-Disposition": "attachment; filename=system_revamp_logs.jsonl"},
    )


@router.delete("/purge")
def purge_old_logs(
    retention_days: int = Query(None, ge=1, le=3650),
    user: AdminUser = Depends(require_role(["SuperAdmin", "OrgAdmin"])),
    db: Session = Depends(get_db),
):
    """Deletes endpoint logs older than retention_days to control database growth."""
    days = retention_days if retention_days is not None else max(1, settings.LOG_RETENTION_DAYS)
    cutoff = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=days)
    q = db.query(DeviceLog).filter(DeviceLog.log_timestamp < cutoff)
    if user.role != "SuperAdmin":
        q = q.filter(DeviceLog.org_id == user.org_id)
    deleted = q.delete(synchronize_session=False)
    db.commit()
    return {
        "deleted_count": deleted,
        "retention_days": days,
        "cutoff": cutoff.isoformat(),
    }
