import hashlib
import json
import os
import subprocess
from pathlib import Path
from typing import Dict, Any, List, Optional


def get_manifest_path() -> Path:
    local_app_data = os.environ.get("LOCALAPPDATA")
    if local_app_data:
        return Path(local_app_data) / "SystemRevamp" / "canary_manifest.json"
    return Path("canary_manifest.json")


def calculate_sha256(file_path: Path) -> Optional[str]:
    if not file_path.is_file():
        return None
    try:
        hasher = hashlib.sha256()
        with open(file_path, "rb") as f:
            while chunk := f.read(65536):
                hasher.update(chunk)
        return hasher.hexdigest()
    except Exception:
        return None


def is_canary_daemon_running() -> bool:
    try:
        # Check if canary-guard.exe is in the process table
        output = subprocess.check_output(
            ["tasklist", "/FI", "IMAGENAME eq canary-guard.exe", "/NH"],
            text=True,
            stderr=subprocess.DEVNULL,
        )
        return "canary-guard.exe" in output
    except Exception:
        return False


def collect_canary_status() -> Dict[str, Any]:
    """
    Audits deployed canary tripwires and checks if the Rust Crumble Wall daemon is active.
    """
    manifest_path = get_manifest_path()
    daemon_active = is_canary_daemon_running()

    if not manifest_path.exists():
        return {
            "status": "not_deployed",
            "daemon_running": daemon_active,
            "total_canaries": 0,
            "intact_canaries": 0,
            "compromised_canaries": 0,
            "breach_detected": False,
            "details": [],
        }

    try:
        with open(manifest_path, "r", encoding="utf-8") as f:
            traps = json.load(f)
    except Exception as e:
        return {
            "status": "error",
            "error": str(e),
            "daemon_running": daemon_active,
            "total_canaries": 0,
            "breach_detected": False,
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
            if current_hash == expected_hash:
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
        "details": details,
    }
