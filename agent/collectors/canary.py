import hashlib
import json
import os
import shutil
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
    """
    Computes SHA256 with fallback reads for locked files.
    """
    if not file_path.is_file():
        return None
    try:
        hasher = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(65536):
                hasher.update(chunk)
        return hasher.hexdigest()
    except (PermissionError, OSError):
        # File may be locked by active malware/ransomware process; attempt fallback unbuffered read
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

    # 3. Fallback event log freshness heuristic (requires real Heartbeat/breach event < 90s old)
    try:
        import time as _time
        log_path = get_fallback_log_path()
        if log_path.exists():
            age_seconds = _time.time() - log_path.stat().st_mtime
            if age_seconds < 90:
                recent = read_recent_canary_events(limit=1)
                if recent and recent[0].get("type") in ("Heartbeat", "CanaryBreached", "ContainmentExecuted"):
                    return True
    except Exception:
        pass

    return False


def find_canary_guard_binary(custom_path: Optional[str] = None) -> Optional[Path]:
    """
    Locates the canary-guard.exe executable using multi-directory search.
    """
    if custom_path:
        p = Path(custom_path)
        if p.is_file() and os.access(p, os.X_OK):
            return p

    current_file = Path(__file__).resolve()
    candidate_paths = [
        current_file.parent.parent / "bin" / "canary-guard.exe",
        current_file.parent.parent.parent / "canary_guard" / "bin" / "canary-guard.exe",
        current_file.parent.parent.parent / "canary_guard" / "target" / "release" / "canary-guard.exe",
    ]

    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        candidate_paths.append(Path(local_app_data) / "SystemRevamp" / "bin" / "canary-guard.exe")

    for path in candidate_paths:
        if path.is_file():
            return path

    which_result = shutil.which("canary-guard.exe")
    if which_result:
        return Path(which_result)

    return None


def ensure_canary_daemon_active(
    auto_contain: bool = False,
    binary_path: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Self-healing watchdog: If canary-guard.exe is inactive, automatically respawns it.
    """
    if is_canary_daemon_running():
        return {"running": True, "spawned": False, "message": "Daemon already running"}

    bin_path = find_canary_guard_binary(binary_path)
    if not bin_path:
        return {
            "running": False,
            "spawned": False,
            "error": "canary-guard.exe binary not found in standard deployment paths",
        }

    cmd = [str(bin_path)]
    if auto_contain:
        cmd.append("--auto-contain")

    try:
        creationflags = 0
        if os.name == "nt":
            # DETACHED_PROCESS (0x00000008) | CREATE_NO_WINDOW (0x08000000)
            creationflags = 0x08000008

        proc = subprocess.Popen(
            cmd,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=creationflags,
        )
        return {
            "running": True,
            "spawned": True,
            "pid": proc.pid,
            "message": f"Successfully spawned Canary Guard daemon (PID: {proc.pid})",
        }
    except Exception as e:
        return {
            "running": False,
            "spawned": False,
            "error": f"Failed to spawn Canary Guard daemon: {str(e)}",
        }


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
        candidate_dirs.extend([
            base / "Documents",
            base / "Desktop",
            base / "Pictures",
            base / "Downloads",
        ])

    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        candidate_dirs.append(Path(local_app_data) / "SystemRevamp" / "Decoys")

    if os.environ.get("PUBLIC"):
        candidate_dirs.append(Path(os.environ["PUBLIC"]) / "Documents")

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


def collect_canary_status(auto_heal: bool = False) -> Dict[str, Any]:
    """
    Audits deployed canary tripwires and checks if the Rust Crumble Wall daemon is active.
    Fully fault-tolerant with automatic manifest discovery and fallback JSONL event extraction.
    """
    if auto_heal and not is_canary_daemon_running():
        ensure_canary_daemon_active()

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
            elif current_hash is None:
                status = "locked_unreadable"
                compromised_count += 1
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
