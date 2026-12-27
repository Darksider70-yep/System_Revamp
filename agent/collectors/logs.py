import datetime
import json
import os
import platform
import re
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional

from agent.config import AGENT_DATA_DIR, agent_config
from agent.collectors.canary import get_fallback_log_path, collect_canary_status
from agent.logging_config import AGENT_LOG_FILE
from agent.queue import get_dead_letter_count, get_pending_count

_CURSOR_FILE = AGENT_DATA_DIR / "log_cursors.json"
_MAX_MESSAGE_LENGTH = 2000

_SECRET_PATTERNS = [
    (re.compile(r"(?i)(bearer\s+)[A-Za-z0-9\-._~+/]+=*"), r"\1[REDACTED]"),
    (re.compile(r'(?i)(device_token|command_signing_key|api_key|vt_api_key|password|secret_key|auth_token)(["\']?\s*[:=]\s*["\']?)([^\s"\',}]+)'), r"\1\2[REDACTED]"),
    (re.compile(r"(?i)(x-device-token\s*[:=]\s*)([^\s,;]+)"), r"\1[REDACTED]"),
]


def redact_secrets(text: str) -> str:
    """Removes tokens, API keys, and passwords before shipping logs off an endpoint."""
    if not text:
        return ""
    cleaned = str(text)
    for pattern, repl in _SECRET_PATTERNS:
        cleaned = pattern.sub(repl, cleaned)
    if len(cleaned) > _MAX_MESSAGE_LENGTH:
        cleaned = cleaned[: _MAX_MESSAGE_LENGTH - 3] + "..."
    return cleaned


def _load_cursors() -> Dict[str, int]:
    try:
        if _CURSOR_FILE.exists():
            data = json.loads(_CURSOR_FILE.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return {str(k): int(v) for k, v in data.items()}
    except Exception:
        pass
    return {}


def _save_cursors(cursors: Dict[str, int]) -> None:
    try:
        _CURSOR_FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = _CURSOR_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(cursors), encoding="utf-8")
        tmp.replace(_CURSOR_FILE)
    except Exception:
        pass


def _infer_level(message: str, default: str = "INFO") -> str:
    upper = message.upper()
    if "CRITICAL" in upper or "FATAL" in upper or "BREACH" in upper:
        return "CRITICAL"
    if "ERROR" in upper or "[ERR]" in upper or "FAILED" in upper:
        return "ERROR"
    if "WARN" in upper or "[!]" in upper:
        return "WARNING"
    if "DEBUG" in upper:
        return "DEBUG"
    return default


def _tail_file_incremental(
    file_path: Path,
    source_name: str,
    cursors: Dict[str, int],
    max_entries: int = 100,
    is_jsonl: bool = False,
) -> List[Dict[str, Any]]:
    entries: List[Dict[str, Any]] = []
    if not file_path.exists() or not file_path.is_file():
        return entries

    key = str(file_path)
    try:
        file_size = file_path.stat().st_size
        offset = cursors.get(key, 0)
        # Handle log rotation / truncation
        if offset > file_size or offset < 0:
            offset = 0

        with open(file_path, "r", encoding="utf-8", errors="replace") as f:
            f.seek(offset)
            raw_lines = f.readlines()
            new_offset = f.tell()

        for line in raw_lines[-max_entries:]:
            text = line.strip()
            if not text:
                continue
            level = _infer_level(text)
            ts = datetime.datetime.now(datetime.timezone.utc).isoformat()
            metadata: Dict[str, Any] = {}

            if is_jsonl:
                try:
                    parsed = json.loads(text)
                    if isinstance(parsed, dict):
                        ev_type = parsed.get("type", "CanaryEvent")
                        payload = parsed.get("payload", {})
                        if ev_type == "Heartbeat":
                            continue
                        if ev_type == "CanaryBreached":
                            level = "CRITICAL"
                        elif ev_type == "ContainmentExecuted":
                            level = "WARNING"
                        metadata = {"event_type": ev_type}
                        text = f"{ev_type}: {json.dumps(payload, separators=(',', ':'))}"
                        if isinstance(payload, dict):
                            inc = payload.get("incident")
                            if isinstance(inc, dict) and inc.get("timestamp"):
                                ts = str(inc["timestamp"])
                except json.JSONDecodeError:
                    pass

            entries.append({
                "source": source_name,
                "level": level,
                "message": redact_secrets(text),
                "timestamp": ts,
                "metadata": metadata,
            })

        cursors[key] = new_offset
    except Exception:
        pass

    return entries


def collect_os_event_logs(max_events: int = 25) -> List[Dict[str, Any]]:
    """Collects recent Warning/Error/Critical OS event logs (Windows Event Log or Linux journald/syslog)."""
    entries: List[Dict[str, Any]] = []
    system = platform.system()
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()

    if system == "Windows":
        ps_cmd = (
            f"Get-WinEvent -FilterHashtable @{{LogName='System','Application'; Level=1,2,3}} "
            f"-MaxEvents {int(max_events)} -ErrorAction SilentlyContinue | "
            f"Select-Object TimeCreated, LogName, LevelDisplayName, ProviderName, Id, Message | "
            f"ConvertTo-Json -Compress"
        )
        try:
            res = subprocess.run(
                ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_cmd],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=12,
                check=False,
            )
            if res.returncode == 0 and res.stdout.strip():
                raw = json.loads(res.stdout)
                items = [raw] if isinstance(raw, dict) else (raw if isinstance(raw, list) else [])
                for item in items:
                    lvl_raw = str(item.get("LevelDisplayName") or "WARNING").upper()
                    level = "CRITICAL" if "CRIT" in lvl_raw else ("ERROR" if "ERR" in lvl_raw else "WARNING")
                    msg = str(item.get("Message") or "").replace("\r", " ").replace("\n", " ").strip()
                    provider = str(item.get("ProviderName") or "Windows")
                    ev_id = item.get("Id", 0)
                    log_name = str(item.get("LogName") or "System")
                    entries.append({
                        "source": f"windows_event_{log_name.lower()}",
                        "level": level,
                        "message": redact_secrets(f"[{provider} #{ev_id}] {msg}"),
                        "timestamp": now_iso,
                        "metadata": {"provider": provider, "event_id": ev_id, "log_name": log_name},
                    })
        except Exception:
            pass
    elif system == "Linux":
        try:
            res = subprocess.run(
                ["journalctl", "-p", "warning", "-n", str(int(max_events)), "--no-pager", "-o", "short-iso"],
                capture_output=True,
                text=True,
                timeout=8,
                check=False,
            )
            if res.returncode == 0 and res.stdout.strip():
                for line in res.stdout.splitlines():
                    text = line.strip()
                    if not text or text.startswith("-- "):
                        continue
                    entries.append({
                        "source": "linux_journald",
                        "level": _infer_level(text, default="WARNING"),
                        "message": redact_secrets(text),
                        "timestamp": now_iso,
                        "metadata": {},
                    })
        except Exception:
            syslog_path = Path("/var/log/syslog")
            if syslog_path.exists():
                try:
                    lines = syslog_path.read_text(encoding="utf-8", errors="replace").splitlines()
                    for line in lines[-max_events:]:
                        if line.strip():
                            entries.append({
                                "source": "linux_syslog",
                                "level": _infer_level(line, default="INFO"),
                                "message": redact_secrets(line.strip()),
                                "timestamp": now_iso,
                                "metadata": {},
                            })
                except Exception:
                    pass

    return entries


def collect_endpoint_logs(
    include_os_events: bool = True,
    max_per_source: int = 100,
    reset_cursors: bool = False,
) -> Dict[str, Any]:
    """Collects incremental, secret-redacted logs from agent, Canary Guard, and OS event logs."""
    cursors = {} if reset_cursors else _load_cursors()
    collected: List[Dict[str, Any]] = []

    # 1. Agent rotating log file
    collected.extend(
        _tail_file_incremental(AGENT_LOG_FILE, "agent", cursors, max_entries=max_per_source, is_jsonl=False)
    )

    # 2. Canary Guard JSONL fallback event stream
    collected.extend(
        _tail_file_incremental(get_fallback_log_path(), "canary_guard", cursors, max_entries=max_per_source, is_jsonl=True)
    )

    # 3. OS critical/error/warning event logs
    if include_os_events:
        collected.extend(collect_os_event_logs(max_events=min(max_per_source, 30)))

    if not reset_cursors:
        _save_cursors(cursors)

    return {
        "device_id": agent_config.device_id or "",
        "collected_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "queue_pending": get_pending_count(),
        "queue_dead_letter": get_dead_letter_count(),
        "entries": collected,
    }


def build_support_bundle() -> Dict[str, Any]:
    """Builds a sanitized diagnostic support bundle without leaking tokens or signing keys."""
    logs_payload = collect_endpoint_logs(include_os_events=True, max_per_source=100, reset_cursors=True)
    canary_status = collect_canary_status(auto_heal=False)
    return {
        "generated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "agent": {
            "version": agent_config.agent_version,
            "server_url": agent_config.server_url,
            "device_id": agent_config.device_id,
            "org_id": agent_config.org_id,
            "lab_id": agent_config.lab_id,
            "enrolled": agent_config.is_enrolled(),
            "poll_interval_seconds": agent_config.poll_interval_seconds,
            "heartbeat_interval_seconds": agent_config.heartbeat_interval_seconds,
            "command_poll_interval_seconds": agent_config.command_poll_interval_seconds,
        },
        "platform": {
            "system": platform.system(),
            "release": platform.release(),
            "version": platform.version(),
            "machine": platform.machine(),
            "python_version": platform.python_version(),
        },
        "queue": {
            "pending_reports": get_pending_count(),
            "dead_letter_reports": get_dead_letter_count(),
        },
        "canary_guard": {
            "status": canary_status.get("status"),
            "daemon_running": canary_status.get("daemon_running"),
            "total_canaries": canary_status.get("total_canaries"),
            "compromised_canaries": canary_status.get("compromised_canaries"),
        },
        "logs_count": len(logs_payload["entries"]),
        "logs": logs_payload["entries"],
    }
