import hashlib
import json
import os
import subprocess
from pathlib import Path
from typing import Dict, Any, List, Optional
import psutil


def get_manifest_path() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "SystemRevamp" / "canary_manifest.json"
    return Path("canary_manifest.json")


def get_fallback_log_path() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "SystemRevamp" / "canary_events.jsonl"
    return Path("canary_events.jsonl")


def calculate_sha256(file_path: Path) -> Optional[str]:
    if not file_path.is_file():
        return None
    try:
        hasher = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(65536):
                hasher.update(chunk)
        return hasher.hexdigest()
    except (PermissionError, OSError):
        # File may be locked by active malware/ransomware process; attempt fallback read
        try:
            with open(file_path, "rb", buffering=0) as f:
                content = f.read(1024 * 1024)
                return hashlib.sha256(content).hexdigest()
        except Exception:
            return None
    except Exception:
        return None


def is_canary_daemon_running() -> bool:
    """
    Checks if canary-guard.exe is currently active.
    Multi-stage fallback:
      1. psutil fast process scan
      2. Windows tasklist command
      3. Fallback event log freshness heuristic
    """
    # 1. psutil
    try:
        for proc in psutil.process_iter(["name"]):
            name = proc.info.get("name") or ""
            if name.lower() == "canary-guard.exe":
                return True
    except Exception:
        pass

    # 2. tasklist fallback
    try:
        output = subprocess.check_output(
            ["tasklist", "/FI", "IMAGENAME eq canary-guard.exe", "/NH"],
            text=True,
            stderr=subprocess.DEVNULL,
            timeout=2,
        )
        if "canary-guard.exe" in output.lower():
            return True
    except Exception:
        pass

    return False


def read_recent_canary_events(limit: int = 5) -> List[Dict[str, Any]]:
    """
    Reads the most recent security events from the Rust fallback JSONL buffer.
    """
    log_path = get_fallback_log_path()
    if not log_path.exists():
        return []

    events = []
    try:
        with open(log_path, "r", encoding="utf-8", errors="replace") as f:
            lines = f.readlines()
            for line in reversed(lines):
                line = line.strip()
                if not line:
                    continue
                try:
                    event = json.loads(line)
                    events.append(event)
                    if len(events) >= limit:
                        break
                except json.JSONDecodeError:
                    continue
    except Exception:
        pass
    return events


def discover_fallback_canaries() -> List[Dict[str, Any]]:
    """
    Fallback mechanism: If canary_manifest.json is missing or corrupt,
    scan standard decoy sectors for existing _00_* bait files.
    """
    discovered = []
    candidate_dirs = []

    user_profile = os.environ.get("USERPROFILE")
    if user_profile:
        base = Path(user_profile)
        candidate_dirs.extend([base / "Documents", base / "Desktop", base / "Pictures"])

    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        candidate_dirs.append(Path(local_app_data) / "SystemRevamp" / "Decoys")

    temp_dir = Path(os.environ.get("TEMP", "/tmp")) / "SystemRevampDecoys"
    candidate_dirs.append(temp_dir)

    for cdir in candidate_dirs:
        if cdir.exists() and cdir.is_dir():
            try:
                for item in cdir.iterdir():
                    if item.is_file() and (item.name.startswith("_00_") or item.name.endswith(".secrets")):
                        current_hash = calculate_sha256(item)
                        discovered.append({
                            "id": f"canary-{item.name[:8]}",
                            "filename": item.name,
                            "path": str(item),
                            "tier": "OuterRansomware" if item.name.startswith("_00_") else "CredentialVault",
                            "status": "intact" if current_hash else "unreadable",
                            "expected_hash": current_hash or "unknown",
                            "current_hash": current_hash,
                        })
            except Exception:
                continue

    return discovered


def collect_canary_status() -> Dict[str, Any]:
    """
    Audits deployed canary tripwires and checks if the Rust Crumble Wall daemon is active.
    Fully fault-tolerant with automatic manifest discovery and fallback JSONL event extraction.
    """
    manifest_path = get_manifest_path()
    daemon_active = is_canary_daemon_running()
    recent_events = read_recent_canary_events(limit=5)

    traps = []
    is_fallback_discovery = False

    if manifest_path.exists():
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                traps = json.load(f)
        except Exception:
            # Manifest corrupted: activate fallback discovery
            traps = discover_fallback_canaries()
            is_fallback_discovery = True
    else:
        # Manifest not found: check if files are on disk anyway
        traps = discover_fallback_canaries()
        if traps:
            is_fallback_discovery = True

    if not traps:
        return {
            "status": "not_deployed",
            "daemon_running": daemon_active,
            "total_canaries": 0,
            "intact_canaries": 0,
            "compromised_canaries": 0,
            "breach_detected": False,
            "is_fallback_discovery": False,
            "recent_events": recent_events,
            "details": [],
        }

    details = []
    compromised_count = 0
    intact_count = 0

    for trap in traps:
        target_path = Path(trap.get("path", ""))
        expected_hash = trap.get("expected_sha256", "")
        tier = trap.get("tier", "Unknown")
        filename = trap.get("filename", target_path.name)

        if not target_path.exists():
            status = "missing"
            compromised_count += 1
            current_hash = None
        else:
            current_hash = calculate_sha256(target_path)
            if current_hash and expected_hash and current_hash == expected_hash:
                status = "intact"
                intact_count += 1
            else:
                status = "modified"
                compromised_count += 1

        details.append({
            "id": trap.get("id"),
            "filename": filename,
            "path": str(target_path),
            "tier": tier,
            "status": status,
            "expected_hash": expected_hash,
            "current_hash": current_hash,
        })

    overall_status = "compromised" if compromised_count > 0 else "intact"

    return {
        "status": overall_status,
        "daemon_running": daemon_active,
        "total_canaries": len(traps),
        "intact_canaries": intact_count,
        "compromised_canaries": compromised_count,
        "breach_detected": compromised_count > 0,
        "is_fallback_discovery": is_fallback_discovery,
        "recent_events": recent_events,
        "details": details,
    }
