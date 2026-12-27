import argparse
import logging
import os
import platform
import subprocess
import sys
import time
from pathlib import Path
from typing import Tuple, Optional, Callable

try:
    import win32serviceutil
    import win32service
    import win32event
    import servicemanager
    HAVE_PYWIN32 = True
except ImportError:
    HAVE_PYWIN32 = False

from agent.config import agent_config
from agent.collectors.canary import ensure_canary_daemon_active
from agent.main import scan_and_report, poll_and_execute_commands, send_heartbeat, collect_and_upload_logs
from agent.queue import flush_queue
from agent.security.hardening import apply_installation_acls, protect_sensitive_file

logger = logging.getLogger("systemrevamp.agent.service")

SERVICE_NAME = "SystemRevampAgent"
SERVICE_DISPLAY_NAME = "System Revamp Enterprise Fleet Agent"
SERVICE_DESCRIPTION = "Autonomous fleet endpoint intelligence, driver diagnostics, and cyber deception collector for System Revamp."


if HAVE_PYWIN32:
    class SystemRevampAgentService(win32serviceutil.ServiceFramework):
        _svc_name_ = SERVICE_NAME
        _svc_display_name_ = SERVICE_DISPLAY_NAME
        _svc_description_ = SERVICE_DESCRIPTION

        def __init__(self, args):
            super().__init__(args)
            self.stop_event = win32event.CreateEvent(None, 0, 0, None)
            self.is_running = True

        def SvcStop(self):
            self.ReportServiceStatus(win32service.SERVICE_STOP_PENDING)
            self.is_running = False
            win32event.SetEvent(self.stop_event)

        def SvcDoRun(self):
            servicemanager.LogMsg(
                servicemanager.EVENTLOG_INFORMATION_TYPE,
                servicemanager.PYS_SERVICE_STARTED,
                (self._svc_name_, "")
            )
            run_service_daemon(stop_checker=lambda: not self.is_running)


def run_service_daemon(demo_fast: bool = False, stop_checker: Optional[Callable[[], bool]] = None):
    """Autonomous continuous daemon loop for the System Revamp Agent.
    Runs scans, polls commands, sends heartbeats, flushes offline queues,
    and maintains the Canary Guard deception watchdog."""
    print(f"[*] Starting {SERVICE_DISPLAY_NAME}...")

    if demo_fast or agent_config.is_demo_fast:
        agent_config.set_demo_fast_mode(True)

    # 1. Self-defense hardening check on startup
    if platform.system() == "Windows":
        base_dir = Path(__file__).resolve().parent
        apply_installation_acls(str(base_dir))
        config_path = base_dir.parent / "agent_config.json"
        if config_path.exists():
            protect_sensitive_file(str(config_path))

    # 2. Check enrollment
    if not agent_config.is_enrolled():
        print("[!] Agent not yet enrolled. Awaiting enrollment configuration...")
        while not agent_config.is_enrolled():
            if stop_checker and stop_checker():
                print("[*] Service stop requested during enrollment wait. Exiting cleanly.")
                return
            time.sleep(5)
            agent_config.load()
            if agent_config.is_enrolled():
                print(f"[✓] Enrolled with device GUID: {agent_config.device_id}")
                break

    # 3. Ensure Canary Guard Deception Daemon is active
    try:
        ensure_canary_daemon_active()
    except Exception as e:
        print(f"[!] Canary Guard self-healing notice: {e}")

    # 4. Initial baseline telemetry scan
    scan_and_report()

    last_scan_time = time.time()
    last_heartbeat_time = 0
    last_command_poll_time = 0
    last_canary_check_time = 0
    last_log_upload_time = 0

    print(f"[✓] {SERVICE_DISPLAY_NAME} is active and monitoring.")

    while True:
        if stop_checker and stop_checker():
            print("[*] Service stop signal received. Exiting daemon loop.")
            break

        now = time.time()

        # Heartbeat
        if now - last_heartbeat_time >= agent_config.heartbeat_interval_seconds:
            send_heartbeat()
            last_heartbeat_time = now

        # Command Polling
        if now - last_command_poll_time >= agent_config.command_poll_interval_seconds:
            poll_and_execute_commands()
            last_command_poll_time = now

        # Telemetry Full Scan
        if now - last_scan_time >= agent_config.poll_interval_seconds:
            scan_and_report()
            last_scan_time = now

        # Periodic Log Collection & Upload
        if now - last_log_upload_time >= agent_config.poll_interval_seconds:
            try:
                collect_and_upload_logs(include_os_events=True)
            except Exception as e:
                logger.warning("Log collection upload notice: %s", e)
            last_log_upload_time = now

        # Canary Guard Watchdog (every 60s)
        if now - last_canary_check_time >= 60:
            try:
                ensure_canary_daemon_active()
            except Exception as e:
                logger.warning("Canary Guard watchdog notice: %s", e)
            last_canary_check_time = now

        # Offline Queue Retry
        flush_queue()

        time.sleep(2)


def install_service(install_dir: str = None, python_exe: str = None) -> Tuple[bool, str]:
    """Registers SystemRevampAgent as an auto-start Windows Service with automatic recovery actions."""
    if platform.system() != "Windows":
        return False, "Windows Services can only be installed on Windows systems."

    py_bin = python_exe or sys.executable
    target_dir = Path(install_dir) if install_dir else Path(__file__).resolve().parent.parent

    # Launch command with SCM dispatcher flag
    bin_path = f'"{py_bin}" -m agent.service --service'

    try:
        # 1. Create service in SCM
        create_cmd = [
            "sc.exe",
            "create",
            SERVICE_NAME,
            f"binPath= {bin_path}",
            "start= auto",
            f"DisplayName= {SERVICE_DISPLAY_NAME}",
        ]
        res = subprocess.run(create_cmd, capture_output=True, text=True, timeout=15, check=False)
        if res.returncode != 0 and "exists" not in res.stdout.lower() and "exists" not in res.stderr.lower():
            return False, f"Failed to create service: {res.stdout} {res.stderr}"

        # 2. Set description
        desc_cmd = [
            "sc.exe",
            "description",
            SERVICE_NAME,
            SERVICE_DESCRIPTION,
        ]
        subprocess.run(desc_cmd, capture_output=True, timeout=10, check=False)

        # 3. Configure Failure Recovery Actions (restart after 5s, 10s, 60s)
        failure_cmd = [
            "sc.exe",
            "failure",
            SERVICE_NAME,
            "reset= 86400",
            "actions= restart/5000/restart/10000/restart/60000",
        ]
        subprocess.run(failure_cmd, capture_output=True, timeout=10, check=False)

        # 4. Apply NTFS security hardening to directory
        apply_installation_acls(str(target_dir))

        return True, "Successfully installed SystemRevampAgent as a resilient Windows Service."
    except Exception as e:
        return False, f"Error configuring Windows Service: {e}"


def uninstall_service() -> Tuple[bool, str]:
    """Stops and unregisters the SystemRevampAgent Windows Service."""
    if platform.system() != "Windows":
        return False, "Windows Services are only supported on Windows."

    try:
        subprocess.run(["sc.exe", "stop", SERVICE_NAME], capture_output=True, timeout=10, check=False)
        time.sleep(1)
        res = subprocess.run(["sc.exe", "delete", SERVICE_NAME], capture_output=True, text=True, timeout=10, check=False)
        if res.returncode == 0 or "does not exist" in res.stdout.lower() or "does not exist" in res.stderr.lower():
            return True, "Successfully deleted SystemRevampAgent Windows Service."
        return False, f"Failed to delete service: {res.stdout} {res.stderr}"
    except Exception as e:
        return False, f"Error deleting Windows Service: {e}"


def query_service_status() -> str:
    """Queries current service status via sc.exe query."""
    if platform.system() != "Windows":
        return "UNSUPPORTED"

    try:
        res = subprocess.run(["sc.exe", "query", SERVICE_NAME], capture_output=True, text=True, timeout=10, check=False)
        output = res.stdout.upper()
        if "RUNNING" in output:
            return "RUNNING"
        elif "STOPPED" in output:
            return "STOPPED"
        elif "START_PENDING" in output:
            return "START_PENDING"
        elif "STOP_PENDING" in output:
            return "STOP_PENDING"
        elif "DOES NOT EXIST" in output or res.returncode != 0:
            return "NOT_INSTALLED"
        return "UNKNOWN"
    except Exception:
        return "ERROR"


def main():
    if len(sys.argv) > 1 and sys.argv[1] in ("--service", "/service"):
        if HAVE_PYWIN32:
            try:
                servicemanager.Initialize()
                servicemanager.PrepareToHostSingle(SystemRevampAgentService)
                servicemanager.StartServiceCtrlDispatcher()
                sys.exit(0)
            except Exception as e:
                logger.error("Service controller dispatcher error: %s", e)
        run_service_daemon()
        sys.exit(0)

    parser = argparse.ArgumentParser(description="System Revamp Enterprise Windows Service Manager")
    parser.add_argument("action", nargs="?", default="run", choices=["run", "install", "uninstall", "start", "stop", "status"])
    parser.add_argument("--demo-fast", action="store_true", help="Enable high-frequency demo mode intervals")
    parser.add_argument("--service", action="store_true", help="Run under Windows Service Control Manager")

    args = parser.parse_args()

    if args.service:
        if HAVE_PYWIN32:
            try:
                servicemanager.Initialize()
                servicemanager.PrepareToHostSingle(SystemRevampAgentService)
                servicemanager.StartServiceCtrlDispatcher()
                sys.exit(0)
            except Exception as e:
                logger.error("Service controller dispatcher error: %s", e)
        run_service_daemon(demo_fast=args.demo_fast)
    elif args.action == "run":
        run_service_daemon(demo_fast=args.demo_fast)
    elif args.action == "install":
        success, msg = install_service()
        print(f"[{'✓' if success else 'x'}] {msg}")
        sys.exit(0 if success else 1)
    elif args.action == "uninstall":
        success, msg = uninstall_service()
        print(f"[{'✓' if success else 'x'}] {msg}")
        sys.exit(0 if success else 1)
    elif args.action == "start":
        res = subprocess.run(["sc.exe", "start", SERVICE_NAME], capture_output=True, text=True)
        print(f"[*] sc.exe start:\n{res.stdout}{res.stderr}")
    elif args.action == "stop":
        res = subprocess.run(["sc.exe", "stop", SERVICE_NAME], capture_output=True, text=True)
        print(f"[*] sc.exe stop:\n{res.stdout}{res.stderr}")
    elif args.action == "status":
        st = query_service_status()
        print(f"[*] Service Status [{SERVICE_NAME}]: {st}")


if __name__ == "__main__":
    main()
