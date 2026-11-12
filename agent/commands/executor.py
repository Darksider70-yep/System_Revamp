import json
import logging
import os
import platform
import subprocess
import time
from typing import Dict, Any, Tuple, Optional, Set
from agent.collectors.drivers import collect_drivers, evaluate_driver_remediation_policy
from agent.collectors.protection import audit_software_binary
from agent.collectors.software import collect_installed_software

logger = logging.getLogger("systemrevamp.agent.executor")

_EXECUTED_NONCES: Set[str] = set()


def validate_command_envelope(params: dict) -> Tuple[bool, Optional[str]]:
    """
    Validates command expiry and replay protection (Patent Claim Set 2, Claim 6).
    Rejects commands that are expired or previously used.
    """
    now = time.time()
    expires_at = params.get("expires_at") if "expires_at" in params else params.get("_cmd_expires_at")
    if expires_at is not None:
        try:
            if float(expires_at) < now:
                return False, f"Command rejected: Expired at timestamp {expires_at} (current: {now})"
        except (ValueError, TypeError):
            pass

    nonce = params.get("nonce") or params.get("_cmd_nonce")
    if nonce:
        if str(nonce) in _EXECUTED_NONCES:
            return False, f"Command rejected: Duplicate nonce '{nonce}' detected (replay attack protection)."
        _EXECUTED_NONCES.add(str(nonce))

    return True, None


def _query_pnp_device_info(device_id: str) -> Dict[str, Any]:
    """Interrogates CIM for exact device status, error code, and class GUID."""
    if platform.system() != "Windows" or not device_id:
        return {}
    try:
        clean_id = device_id.replace("'", "''")
        ps_cmd = (
            f"Get-CimInstance Win32_PnPEntity | "
            f"Where-Object {{ $_.DeviceID -eq '{clean_id}' }} | "
            f"Select-Object Name, DeviceID, Status, ConfigManagerErrorCode, PNPClass, ClassGuid | "
            f"ConvertTo-Json -Compress"
        )
        res = subprocess.run(
            ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_cmd],
            capture_output=True,
            text=True,
            timeout=12,
            check=False,
        )
        if res.returncode == 0 and res.stdout.strip():
            raw = json.loads(res.stdout)
            if isinstance(raw, dict):
                return raw
    except Exception as exc:
        logger.debug("PnP CIM query notice: %s", exc)
    return {}


def execute_rescan(params: dict, dry_run: bool) -> Tuple[bool, Dict[str, Any], str]:
    if dry_run:
        return True, {"action": "rescan", "status": "dry_run_success"}, "Dry run: inventory rescan simulated."
    # In live mode, caller will trigger scan_and_report
    return True, {"action": "rescan", "status": "completed"}, "Inventory rescan completed successfully."


def execute_scan_drivers(params: dict, dry_run: bool) -> Tuple[bool, Dict[str, Any], str]:
    if dry_run:
        return True, {"action": "scan-drivers", "command": "pnputil /scan-devices"}, "Dry run: pnputil hardware rescan simulated."

    if platform.system() != "Windows":
        return False, {}, "Driver diagnostics only supported on Windows."

    try:
        res = subprocess.run(
            ["pnputil", "/scan-devices"],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        log = res.stdout + ("\n" + res.stderr if res.stderr else "")
        return res.returncode == 0, {"returncode": res.returncode}, log
    except subprocess.TimeoutExpired as e:
        return False, {"error": "timeout", "timeout_seconds": e.timeout}, f"Driver scan timed out after {e.timeout}s"
    except FileNotFoundError:
        return False, {"error": "executable_not_found"}, "Command 'pnputil' not found on system PATH."
    except PermissionError as e:
        return False, {"error": "permission_denied"}, f"Insufficient permissions to scan devices: {e}"
    except Exception as e:
        return False, {"error": str(e)}, str(e)


def execute_enable_device(params: dict, dry_run: bool) -> Tuple[bool, Dict[str, Any], str]:
    # 1. Envelope validation: Nonce replay & Expiry check (Claim Set 2, Claim 6)
    valid, err_msg = validate_command_envelope(params)
    if not valid:
        return False, {"error": "envelope_rejected"}, err_msg

    device_id = (
        params.get("device_id")
        or params.get("deviceId")
        or params.get("instance_id")
        or params.get("device_id_pnp")
    )
    device_name = params.get("device_name") or params.get("name")

    if platform.system() != "Windows":
        return False, {}, "PnP device enable only supported on Windows endpoints."

    # If instance ID not explicitly passed, dynamically resolve from device_name via CIM
    if not device_id and device_name:
        try:
            clean_name = device_name.replace("'", "''")
            ps_lookup = (
                f"Get-CimInstance Win32_PnPEntity | "
                f"Where-Object {{ $_.Name -like '*{clean_name}*' }} | "
                f"Select-Object -ExpandProperty DeviceID -First 1"
            )
            lookup_res = subprocess.run(
                ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps_lookup],
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
            if lookup_res.returncode == 0 and lookup_res.stdout.strip():
                device_id = lookup_res.stdout.strip()
        except Exception as exc:
            logger.debug("PnP name lookup notice: %s", exc)

    if not device_id:
        return False, {}, f"Unable to identify PnP device. Parameter 'device_id' or valid 'device_name' required. Received: {params}"

    if dry_run:
        return True, {"action": "enable-device", "target": device_id}, f"Dry run: Enable device '{device_id}' simulated."

    # 2. Interrogate current hardware device state via CIM
    dev_info = _query_pnp_device_info(device_id)
    curr_code = dev_info.get("ConfigManagerErrorCode", 22)
    dev_class = dev_info.get("PNPClass", "")
    class_guid = dev_info.get("ClassGuid", "")
    resolved_name = dev_info.get("Name", device_name or device_id)

    # 3. Policy Table Gating per Claim Set 2, Claims 1, 4, 5
    policy = evaluate_driver_remediation_policy(resolved_name, dev_class, class_guid, curr_code)

    # Severity Tier Gate (Claim 5: Excludes Critical classes from automated remediation)
    if not policy["automated_permitted"] and not params.get("manual_override", False):
        return False, {
            "error": "automated_remediation_excluded",
            "severity_tier": policy["severity_tier"],
            "policy": policy,
        }, f"Policy Table Gate: {policy['description']}"

    policy_action = policy.get("action", "enable")
    log_messages = []

    try:
        # 4. Action Execution based on Policy Table (Claim 4)
        if policy_action == "disable_enable_cycle":
            # "device failed to start" (Code 10) -> disable-then-enable cycle + re-enumeration
            log_messages.append("Executing disable-then-enable recovery cycle (Claim 4)...")
            subprocess.run(["pnputil", "/disable-device", device_id], capture_output=True, timeout=20, check=False)
            time.sleep(1.0)
            res = subprocess.run(["pnputil", "/enable-device", device_id], capture_output=True, text=True, timeout=25, check=False)
            log_messages.append(res.stdout or "")
            subprocess.run(["pnputil", "/scan-devices"], capture_output=True, timeout=15, check=False)
        else:
            # "disabled" error code (Code 22) -> enable action
            res = subprocess.run(
                ["pnputil", "/enable-device", device_id],
                capture_output=True,
                text=True,
                timeout=25,
                check=False,
            )
            log = res.stdout + ("\n" + res.stderr if res.stderr else "")
            log_messages.append(log)
            if res.returncode != 0 and "enabled successfully" not in log.lower():
                # Fallback to PowerShell
                ps_cmd = f"Enable-PnpDevice -InstanceId '{device_id}' -Confirm:$false -ErrorAction SilentlyContinue"
                res_ps = subprocess.run(
                    ["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", ps_cmd],
                    capture_output=True,
                    text=True,
                    timeout=20,
                    check=False,
                )
                log_messages.append(res_ps.stdout or "")
            subprocess.run(["pnputil", "/scan-devices"], capture_output=True, timeout=15, check=False)

        # 5. Post-Action Verification: Re-query error code (Claim Set 2, Claim 7)
        post_info = _query_pnp_device_info(device_id)
        post_code = post_info.get("ConfigManagerErrorCode", 0)
        full_log = "\n".join([m.strip() for m in log_messages if m.strip()])

        if post_code != 0:
            return False, {
                "returncode": 1,
                "device_id": device_id,
                "remaining_error_code": post_code,
                "status": "remediation_unresolved",
            }, f"{full_log}\nRemediation Failure: Device remains in degraded state with ConfigManagerErrorCode {post_code}."

        return True, {
            "returncode": 0,
            "device_id": device_id,
            "remaining_error_code": 0,
            "status": "healed",
            "policy_applied": policy_action,
        }, f"{full_log}\nRemediation Verified: Device successfully restored to ConfigManagerErrorCode 0."
    except subprocess.TimeoutExpired as e:
        return False, {"error": "timeout", "timeout_seconds": e.timeout}, f"Device remediation timed out after {e.timeout}s"
    except FileNotFoundError:
        return False, {"error": "executable_not_found"}, "Required system command not found on PATH."
    except PermissionError as e:
        return False, {"error": "permission_denied"}, f"Insufficient permissions to remediate device: {e}"
    except Exception as e:
        return False, {"error": str(e)}, str(e)


def execute_upgrade_package(params: dict, dry_run: bool) -> Tuple[bool, Dict[str, Any], str]:
    package_id = params.get("package_id") or params.get("winget_id")
    app_name = params.get("package_name") or params.get("name") or params.get("app_name")

    # If package_id already looks like a valid winget manifest ID (e.g. "Vendor.Package", no spaces), keep it as-is
    is_valid_id = bool(package_id and "." in package_id and " " not in package_id)
    if not is_valid_id:
        from agent.collectors.software import _resolve_winget_id
        candidate = app_name or package_id or ""
        mapped = _resolve_winget_id(candidate)
        if mapped:
            package_id = mapped
        elif package_id and platform.system() == "Windows":
            try:
                import re
                clean_name = re.sub(r"\s*\b(x86|x64|arm64|\d+(\.\d+)+)\b.*", "", package_id, flags=re.IGNORECASE).strip()
                search_query = clean_name if clean_name else package_id
                search_res = subprocess.run(
                    ["winget", "search", "--name", search_query, "--accept-source-agreements"],
                    capture_output=True,
                    text=True,
                    timeout=15,
                    check=False,
                )
                if search_res.returncode == 0 and search_res.stdout:
                    lines = [line.strip() for line in search_res.stdout.splitlines() if line.strip()]
                    dash_idx = -1
                    for idx, line in enumerate(lines):
                        if set(line.replace(" ", "")) <= {"-"}:
                            dash_idx = idx
                            break
                    if dash_idx != -1 and dash_idx + 1 < len(lines):
                        parts = re.split(r"\s{2,}", lines[dash_idx + 1])
                        if len(parts) >= 2:
                            package_id = parts[1].strip()
            except Exception:
                pass

    if not package_id and app_name:
        package_id = app_name

    if not package_id:
        return False, {}, "Missing required package_id parameter."

    id_flag = "--id" if ("." in package_id and " " not in package_id) else "--name"
    cmd_str = f"winget upgrade {id_flag} {package_id} --exact --accept-package-agreements --accept-source-agreements --disable-interactivity"
    if dry_run:
        return True, {"action": "upgrade-package", "command": cmd_str}, f"Dry run preview: {cmd_str}"

    if platform.system() != "Windows":
        return False, {}, "Winget upgrades only supported on Windows endpoints."

    try:
        cmd_args = [
            "winget",
            "upgrade",
            id_flag,
            package_id,
            "--silent",
            "--accept-package-agreements",
            "--accept-source-agreements",
            "--disable-interactivity",
        ]
        if id_flag == "--id":
            cmd_args.append("--exact")

        res = subprocess.run(
            cmd_args,
            capture_output=True,
            text=True,
            timeout=300,
            check=False,
        )
        log = res.stdout + ("\n" + res.stderr if res.stderr else "")
        is_already_latest = (
            "No applicable update found" in log
            or "No available upgrade found" in log
            or "No newer package versions are available" in log
        )
        is_success = res.returncode == 0 or "Successfully installed" in res.stdout
        is_elevation_error = "0x8a150006" in log or "ShellExecute installer failed: 1" in log or ("exit code: 1" in log.lower() and not is_success and not is_already_latest)

        if is_success:
            return True, {"returncode": 0, "package_id": package_id}, log

        if is_already_latest:
            return True, {"returncode": 0, "package_id": package_id, "status": "already_up_to_date"}, f"Package '{package_id}' is already at the latest available version. No update required."

        if is_elevation_error:
            return False, {"returncode": res.returncode, "package_id": package_id, "reason": "elevation_required"}, "Installer failed with exit code 1. Administrator elevation required to install system-wide software."

        return False, {"returncode": res.returncode, "package_id": package_id}, log.strip() if log.strip() else f"Winget upgrade exited with return code {res.returncode}"
    except subprocess.TimeoutExpired as e:
        return False, {"error": "timeout", "timeout_seconds": e.timeout}, f"Package upgrade timed out after {e.timeout}s"
    except FileNotFoundError:
        return False, {"error": "executable_not_found"}, "Windows Package Manager ('winget') not found on system PATH."
    except PermissionError as e:
        return False, {"error": "permission_denied"}, f"Insufficient permissions to execute package upgrade: {e}"
    except Exception as e:
        return False, {"error": str(e)}, str(e)


COMMAND_DISPATCHER = {
    "rescan": execute_rescan,
    "scan-drivers": execute_scan_drivers,
    "enable-device": execute_enable_device,
    "upgrade-package": execute_upgrade_package,
}


def dispatch_command(command_type: str, params: dict, dry_run: bool = False) -> Tuple[bool, Dict[str, Any], str]:
    handler = COMMAND_DISPATCHER.get(command_type)
    if not handler:
        return False, {"error": f"Unknown command type: {command_type}"}, f"Command {command_type} not supported."
    return handler(params, dry_run)


def verify_command_signature(command_id: str, command_type: str, params: dict, received_sig: str, signing_key: str) -> bool:
    """
    Verifies HMAC-SHA256 signature for remediation command execution.
    Matches specification in docs/api_reference.md section 1.5.
    """
    import hmac
    import hashlib
    params_sorted_json = json.dumps(params, sort_keys=True)
    payload = f"{command_id}:{command_type}:{params_sorted_json}".encode("utf-8")
    expected_sig = hmac.new(signing_key.encode("utf-8"), payload, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected_sig, received_sig)


# Functional alias
verify_signature = verify_command_signature
