import hashlib
import os
import platform
import subprocess
from pathlib import Path
from typing import Dict, Any, Optional


def apply_installation_acls(install_dir: str) -> bool:
    """Enforces enterprise NTFS ACL hardening on the installation directory.
    - Grants SYSTEM: Full Control (OI)(CI)(F)
    - Grants Administrators: Full Control (OI)(CI)(F)
    - Grants Users: Read & Execute (OI)(CI)(RX)
    - Strips inheritance from untrusted user directories to prevent DLL planting/hijacking.
    """
    if platform.system() != "Windows":
        return True

    target_path = Path(install_dir).resolve()
    if not target_path.exists():
        return False

    try:
        # 1. Disable inheritance and copy current ACEs
        cmd_inherit = [
            "icacls.exe",
            str(target_path),
            "/inheritance:d",
        ]
        subprocess.run(cmd_inherit, capture_output=True, timeout=10, check=False)

        # 2. Grant SYSTEM full control
        cmd_system = [
            "icacls.exe",
            str(target_path),
            "/grant:r",
            "NT AUTHORITY\\SYSTEM:(OI)(CI)F",
            "/T",
            "/C",
            "/Q",
        ]
        subprocess.run(cmd_system, capture_output=True, timeout=15, check=False)

        # 3. Grant Administrators full control
        cmd_admins = [
            "icacls.exe",
            str(target_path),
            "/grant:r",
            "BUILTIN\\Administrators:(OI)(CI)F",
            "/T",
            "/C",
            "/Q",
        ]
        subprocess.run(cmd_admins, capture_output=True, timeout=15, check=False)

        # 4. Restrict standard Users to Read & Execute only (no write/delete)
        cmd_users = [
            "icacls.exe",
            str(target_path),
            "/grant:r",
            "BUILTIN\\Users:(OI)(CI)RX",
            "/T",
            "/C",
            "/Q",
        ]
        res = subprocess.run(cmd_users, capture_output=True, timeout=15, check=False)
        return res.returncode == 0
    except Exception as e:
        print(f"[SECURITY] [HARDENING] Failed to apply NTFS ACLs to {install_dir}: {e}")
        return False


def protect_sensitive_file(file_path: str) -> bool:
    """Locks down an individual configuration or cryptographic manifest file so only
    SYSTEM and Administrators have write access."""
    if platform.system() != "Windows":
        return True

    target = Path(file_path).resolve()
    if not target.exists():
        return False

    try:
        # Reset file ACL to allow SYSTEM and Administrators full control, remove write for others
        cmds = [
            ["icacls.exe", str(target), "/inheritance:r"],
            ["icacls.exe", str(target), "/grant:r", "NT AUTHORITY\\SYSTEM:F"],
            ["icacls.exe", str(target), "/grant:r", "BUILTIN\\Administrators:F"],
            ["icacls.exe", str(target), "/grant:r", "BUILTIN\\Users:R"],
        ]
        for cmd in cmds:
            subprocess.run(cmd, capture_output=True, timeout=10, check=False)
        return True
    except Exception:
        return False


def calculate_file_sha256(file_path: str) -> Optional[str]:
    """Computes SHA-256 hash of a local executable or library file."""
    p = Path(file_path)
    if not p.is_file():
        return None
    try:
        h = hashlib.sha256()
        with open(p, "rb") as f:
            while chunk := f.read(65536):
                h.update(chunk)
        return h.hexdigest().lower()
    except Exception:
        return None


def verify_authenticode_signature(file_path: str) -> Dict[str, Any]:
    """Verifies Authenticode digital signature on Windows using PowerShell Get-AuthenticodeSignature."""
    if platform.system() != "Windows":
        return {"status": "unsupported_platform", "is_valid": False, "signer": None}

    p = Path(file_path).resolve()
    if not p.exists():
        return {"status": "file_not_found", "is_valid": False, "signer": None}

    ps_script = f"""
    $sig = Get-AuthenticodeSignature -LiteralPath '{str(p).replace("'", "''")}'
    [PSCustomObject]@{{
        Status = $sig.Status.ToString()
        Signer = if ($sig.SignerCertificate) {{ $sig.SignerCertificate.Subject }} else {{ "" }}
        IsValid = ($sig.Status -eq [System.Management.Automation.SignatureStatus]::Valid)
    }} | ConvertTo-Json -Compress
    """

    try:
        res = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", ps_script],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if res.returncode == 0 and res.stdout.strip():
            import json
            data = json.loads(res.stdout.strip())
            return {
                "status": data.get("Status", "Unknown"),
                "is_valid": bool(data.get("IsValid", False)),
                "signer": data.get("Signer") or None,
            }
    except Exception as e:
        return {"status": f"error: {e}", "is_valid": False, "signer": None}

    return {"status": "Unknown", "is_valid": False, "signer": None}
