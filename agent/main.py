import argparse
import json
import os
import platform
import socket
import sys
import time
from typing import Dict, Any

import requests

from agent.config import agent_config
from agent.logging_config import setup_agent_logging
from agent.enrollment import enroll
from agent.queue import enqueue_report, flush_queue
from agent.collectors.system import collect_system_metrics
from agent.collectors.software import collect_installed_software
from agent.collectors.drivers import collect_drivers
from agent.collectors.protection import audit_software_binary
from agent.collectors.logs import collect_endpoint_logs, build_support_bundle
from agent.commands.executor import dispatch_command, verify_command_signature

agent_logger = setup_agent_logging()


if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError, OSError):
        pass
if hasattr(sys.stderr, "reconfigure"):
    try:
        sys.stderr.reconfigure(encoding="utf-8", errors="replace")
    except (AttributeError, ValueError, OSError):
        pass


def run_full_scan(force_refresh: bool = False) -> Dict[str, Any]:
    print("[AGENT] [SCAN] Starting full system telemetry collection...")

    # 1. System metrics
    sys_metrics = collect_system_metrics()

    # 2. Software collection + Binary audit
    raw_software = collect_installed_software(force_refresh=force_refresh)
    processed_software = []
    for sw in raw_software:
        audit = audit_software_binary(sw.get("install_path", ""))
        processed_software.append({
            "name": sw["name"],
            "version": sw["version"],
            "publisher": sw.get("publisher", ""),
            "install_path": sw.get("install_path", ""),
            "binary_sha256": audit["binary_sha256"],
            "signature_status": audit["signature_status"],
            "signer_name": audit["signer_name"],
            "winget_id": sw.get("winget_id"),
            "available_version": sw.get("available_version"),
            "is_package_managed": bool(sw.get("is_package_managed", False) or sw.get("winget_id")),
        })

    # 3. Drivers collection
    drivers = collect_drivers()

    report = {
        "device_id": agent_config.device_id,
        "snapshot_type": "full",
        "software": processed_software,
        "drivers": drivers,
        "system_metrics": sys_metrics,
    }

    print(f"[AGENT] [METRICS] Collected {len(processed_software)} software items, {len(drivers)} drivers.")
    return report


def scan_and_report(force_refresh: bool = False) -> bool:
    if not agent_config.is_enrolled():
        print("[AGENT] [ERROR] Device not enrolled. Cannot report telemetry.")
        return False

    report = run_full_scan(force_refresh=force_refresh)
    enqueue_report("telemetry", report)
    flushed = flush_queue()
    print(f"[AGENT] [REPORT] Telemetry report sent to server ({len(report['software'])} apps, {len(report['drivers'])} drivers).")
    return True


def poll_and_execute_commands():
    """Polls central server for HMAC-signed commands and executes allowlisted actions."""
    if not agent_config.is_enrolled():
        return

    url = f"{agent_config.server_url}/api/v2/agent/commands"
    headers = {
        "X-Device-Token": agent_config.device_token,
        "Content-Type": "application/json",
    }

    try:
        resp = requests.get(url, headers=headers, timeout=5)
        if resp.status_code != 200:
            return

        commands = resp.json()
        if not commands:
            return

        needs_rescan = False
        for cmd in commands:
            cmd_id = cmd["id"]
            cmd_type = cmd["command_type"]
            params = cmd.get("params", {})
            dry_run = cmd.get("dry_run", False)
            sig = cmd.get("signature", "")

            print(f"[AGENT] [CMD] Command received: '{cmd_type}' (ID: {cmd_id}) [Dry-Run: {dry_run}]")

            # Cryptographic HMAC-SHA256 signature verification (fail closed if key missing)
            if not agent_config.command_signing_key:
                print(f"[AGENT] [SECURITY ALERT] Missing command_signing_key; refusing unverified command '{cmd_id}'.")
                result_payload = {
                    "command_id": cmd_id,
                    "device_id": agent_config.device_id or "",
                    "status": "failed",
                    "result": {"error": "missing_signing_key"},
                    "execution_log": "Command rejected: endpoint agent has no command signing key configured.",
                }
                try:
                    resp = requests.post(
                        f"{agent_config.server_url}/api/v2/agent/commands/result",
                        json=result_payload,
                        headers=headers,
                        timeout=10,
                    )
                    if resp.status_code != 200:
                        enqueue_report("commands/result", result_payload)
                except Exception:
                    enqueue_report("commands/result", result_payload)
                continue

            if not sig or not verify_command_signature(cmd_id, cmd_type, params, sig, agent_config.command_signing_key):
                print(f"[AGENT] [SECURITY ALERT] Command '{cmd_id}' signature verification failed! Potential tampering detected.")
                result_payload = {
                    "command_id": cmd_id,
                    "device_id": agent_config.device_id or "",
                    "status": "failed",
                    "result": {"error": "signature_verification_failed"},
                    "execution_log": "Cryptographic signature verification failed. Command rejected by endpoint security guard.",
                }
                try:
                    resp = requests.post(
                        f"{agent_config.server_url}/api/v2/agent/commands/result",
                        json=result_payload,
                        headers=headers,
                        timeout=10,
                    )
                    if resp.status_code != 200:
                        enqueue_report("commands/result", result_payload)
                except Exception:
                    enqueue_report("commands/result", result_payload)
                continue

            # Envelope replay & expiry attributes (Claim Set 2, Claim 6)
            if "nonce" in cmd and "nonce" not in params:
                params["nonce"] = cmd["nonce"]
            if "expires_at" in cmd and "expires_at" not in params:
                params["expires_at"] = cmd["expires_at"]

            # Execute via allowlist dispatcher
            success, result_data, log_output = dispatch_command(cmd_type, params, dry_run=dry_run)
            status_label = "success" if success else "failed"

            if success and not dry_run and cmd_type in ("rescan", "enable-device", "scan-drivers", "upgrade-package"):
                needs_rescan = True

            print(f"[AGENT] [EXEC] Command executed: {status_label.upper()} -> {log_output.strip()[:100]}")

            # Submit result back
            result_payload = {
                "command_id": cmd_id,
                "device_id": agent_config.device_id or "",
                "status": status_label,
                "result": result_data,
                "execution_log": log_output,
            }

            try:
                res_resp = requests.post(
                    f"{agent_config.server_url}/api/v2/agent/commands/result",
                    json=result_payload,
                    headers=headers,
                    timeout=10,
                )
                if res_resp.status_code == 200:
                    print(f"[AGENT] [OK] Result for command '{cmd_type}' submitted to server.")
                else:
                    print(f"[AGENT] [ERR] Failed to submit command result ({res_resp.status_code}); queued for offline retry.")
                    enqueue_report("commands/result", result_payload)
            except requests.RequestException as submit_err:
                print(f"[AGENT] [ERR] Command result submission unreachable ({submit_err}); queued for offline retry.")
                enqueue_report("commands/result", result_payload)

        if needs_rescan:
            print("[AGENT] [REMEDIATION] Triggering post-remediation verification telemetry scan...")
            scan_and_report(force_refresh=True)

    except Exception as e:
        print(f"[AGENT] [ERR] Command poller exception: {e}")


def upload_logs_payload(payload: Dict[str, Any]) -> bool:
    """Uploads redacted endpoint logs to POST /api/v2/agent/logs, queueing offline on failure."""
    if not agent_config.is_enrolled():
        return False
    if not payload.get("entries"):
        return True

    url = f"{agent_config.server_url}/api/v2/agent/logs"
    headers = {
        "X-Device-Token": agent_config.device_token,
        "Content-Type": "application/json",
    }
    try:
        resp = requests.post(url, json=payload, headers=headers, timeout=10)
        if resp.status_code == 200:
            agent_logger.info("Uploaded %d endpoint log entries.", len(payload["entries"]))
            return True
        enqueue_report("logs", payload)
        agent_logger.warning("Log upload HTTP %d; queued %d entries offline.", resp.status_code, len(payload["entries"]))
        return False
    except requests.RequestException as exc:
        enqueue_report("logs", payload)
        agent_logger.warning("Log upload unreachable (%s); queued %d entries offline.", exc, len(payload["entries"]))
        return False


def collect_and_upload_logs(include_os_events: bool = True) -> bool:
    if not agent_config.is_enrolled():
        return False
    payload = collect_endpoint_logs(include_os_events=include_os_events)
    return upload_logs_payload(payload)


def send_heartbeat():
    if not agent_config.is_enrolled():
        return

    try:
        try:
            ip_addr = socket.gethostbyname(socket.gethostname()) if platform.system() == "Windows" else "127.0.0.1"
        except OSError:
            ip_addr = "127.0.0.1"
        headers = {"X-Device-Token": agent_config.device_token}
        requests.post(
            f"{agent_config.server_url}/api/v2/agent/heartbeat",
            json={
                "device_id": agent_config.device_id,
                "ip_address": ip_addr,
            },
            headers=headers,
            timeout=5,
        )
    except requests.RequestException:
        # Expected transient network absence during workstation roaming/offline
        pass
    except Exception as exc:
        print(f"[AGENT] [HEARTBEAT] Unexpected error: {exc}", file=sys.stderr)


def run_daemon(demo_fast: bool = False):
    if not agent_config.is_enrolled():
        print("[AGENT] [ERROR] Error: Agent is not enrolled. Run 'python -m agent.main enroll --token <token>' first.")
        sys.exit(1)

    if demo_fast or agent_config.is_demo_fast:
        agent_config.set_demo_fast_mode(True)
        print("[AGENT] [CONFIG] Demo-Fast mode ACTIVE (Heartbeat: 10s, Command Poll: 5s, Scan: 30s)")

    hostname = socket.gethostname()
    print(f"[AGENT] [START] Starting System Revamp Agent Daemon")
    print(f"[AGENT] [HOST] Hostname: {hostname} | Device GUID: {agent_config.device_id}")
    print(f"[AGENT] [SERVER] Central Server URL: {agent_config.server_url}")

    # Initial scan on startup
    scan_and_report()

    last_scan_time = time.time()
    last_heartbeat_time = 0
    last_command_poll_time = 0
    last_log_upload_time = 0

    while True:
        now = time.time()

        # Heartbeat
        if now - last_heartbeat_time >= agent_config.heartbeat_interval_seconds:
            send_heartbeat()
            last_heartbeat_time = now

        # Command Polling
        if now - last_command_poll_time >= agent_config.command_poll_interval_seconds:
            poll_and_execute_commands()
            last_command_poll_time = now

        # Full Telemetry Scan
        if now - last_scan_time >= agent_config.poll_interval_seconds:
            scan_and_report()
            last_scan_time = now

        # Periodic Log Collection & Upload
        if now - last_log_upload_time >= agent_config.poll_interval_seconds:
            collect_and_upload_logs(include_os_events=True)
            last_log_upload_time = now

        # Offline queue retry
        flush_queue()

        time.sleep(2)


def main():
    parser = argparse.ArgumentParser(description="System Revamp Endpoint Agent")
    subparsers = parser.add_subparsers(dest="command")

    # Enroll command
    enroll_parser = subparsers.add_parser("enroll", help="Enroll this device with the central server")
    enroll_parser.add_argument("--server", default="http://127.0.0.1:8000", help="Central server URL")
    enroll_parser.add_argument("--token", required=True, help="One-time enrollment token")
    enroll_parser.add_argument("--demo-fast", action="store_true", help="Enable fast demo polling intervals")

    # Scan command
    subparsers.add_parser("scan", help="Run a manual on-demand scan and report to server")

    # Daemon command
    daemon_parser = subparsers.add_parser("run-daemon", help="Run agent continuously in background")
    daemon_parser.add_argument("--demo-fast", action="store_true", help="Enable fast demo polling intervals")

    # Log collection / support bundle commands
    subparsers.add_parser("collect-logs", help="Collect and upload endpoint logs to central server")
    bundle_parser = subparsers.add_parser("support-bundle", help="Export sanitized JSON diagnostic bundle")
    bundle_parser.add_argument("--output", default="support_bundle.json", help="Output file path")

    args = parser.parse_args()

    if args.command == "enroll":
        if args.demo_fast:
            agent_config.set_demo_fast_mode(True)
        success = enroll(args.server, args.token)
        if success:
            hostname = socket.gethostname()
            print(f"[AGENT] [ENROLLED] Enrolled as {hostname} ({agent_config.device_id})")
            print("[AGENT] Performing initial baseline scan...")
            scan_and_report()
            print(f"[AGENT] Enrolled as {hostname}, first report sent.")
        sys.exit(0 if success else 1)
    elif args.command == "scan":
        scan_and_report()
    elif args.command == "collect-logs":
        ok = collect_and_upload_logs(include_os_events=True)
        sys.exit(0 if ok else 1)
    elif args.command == "support-bundle":
        bundle = build_support_bundle()
        with open(args.output, "w", encoding="utf-8") as f:
            json.dump(bundle, f, indent=2)
        print(f"[AGENT] [OK] Support bundle written to {args.output} ({bundle['logs_count']} log entries).")
    elif args.command == "run-daemon":
        run_daemon(demo_fast=args.demo_fast)
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
