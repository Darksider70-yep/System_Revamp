import subprocess
import time
import uuid
from unittest.mock import MagicMock, patch

from agent.collectors import protection, software, system
from agent.commands import executor
from agent.queue import (
    _get_connection,
    enqueue_report,
    flush_queue,
    get_dead_letter_count,
    replay_dead_letter_queue,
)
from server.app.services import exposure_engine


def test_malformed_expires_at_rejected():
    valid, err = executor.validate_command_envelope(
        {"nonce": f"malformed_{uuid.uuid4().hex[:12]}", "expires_at": "not-a-number"}
    )
    assert valid is False
    assert "Malformed expires_at" in (err or "")


def test_dispatch_command_enforces_envelope_on_non_driver_commands():
    ok, data, log = executor.dispatch_command(
        "rescan",
        {"nonce": f"rescan_exp_{uuid.uuid4().hex[:12]}", "expires_at": time.time() - 60},
    )
    assert ok is False
    assert data.get("error") == "envelope_rejected"
    assert "Expired" in log


def test_enable_device_cim_failure_does_not_claim_healed():
    dev_info = {
        "Name": "USB Audio",
        "PNPClass": "MEDIA",
        "ClassGuid": "{4d36e96c-e325-11ce-bfc1-08002be10318}",
        "ConfigManagerErrorCode": 22,
    }
    mock_proc = MagicMock(returncode=0, stdout="Enabled successfully", stderr="")

    with patch.object(executor.platform, "system", return_value="Windows"), \
         patch.object(executor, "_query_pnp_device_info", side_effect=[dev_info, {}]), \
         patch.object(executor.subprocess, "run", return_value=mock_proc):
        ok, data, log = executor.execute_enable_device(
            {
                "device_id": "USB\\VID_1234&PID_5678",
                "nonce": f"cim_fail_{uuid.uuid4().hex[:12]}",
                "expires_at": time.time() + 120,
            },
            dry_run=False,
        )

    assert ok is False
    assert data["status"] == "verification_failed"
    assert data["remaining_error_code"] is None
    assert "Verification Unavailable" in log


def test_winget_failure_preserves_stale_cache():
    stale_cache = {
        "git.git": {
            "name": "Git",
            "winget_id": "Git.Git",
            "current_version": "2.45.0",
            "available_version": "2.47.0",
        }
    }
    old_cache = software._WINGET_CACHE
    old_ts = software._LAST_WINGET_SCAN_TIME
    try:
        software._WINGET_CACHE = stale_cache
        software._LAST_WINGET_SCAN_TIME = 0.0  # force TTL expiry
        with patch.object(software.subprocess, "run", side_effect=subprocess.TimeoutExpired("winget", 15)):
            result = software.get_winget_upgrade_candidates(force_refresh=True)
        assert result == stale_cache
    finally:
        software._WINGET_CACHE = old_cache
        software._LAST_WINGET_SCAN_TIME = old_ts


def test_authenticode_error_returns_scan_error_not_unsigned():
    with patch.object(protection.platform, "system", return_value="Windows"), \
         patch.object(protection.os.path, "isfile", return_value=True), \
         patch.object(protection.subprocess, "run", side_effect=subprocess.TimeoutExpired("powershell", 8)):
        status, signer = protection.check_authenticode_signature("C:\\fake\\app.exe")
    assert status == "ScanError"
    assert signer == ""


def test_replay_dead_letter_queue_restores_pending_report():
    marker = "dlq_replay_test_marker"
    with _get_connection() as conn:
        conn.execute(
            "INSERT INTO dead_letter_reports (report_type, payload_json, attempts, failed_at, reason) VALUES (?, ?, ?, ?, ?)",
            ("telemetry", f'{{"marker": "{marker}"}}', 25, time.time(), "test"),
        )
        conn.commit()

    before = get_dead_letter_count()
    replayed = replay_dead_letter_queue(limit=50)
    assert replayed >= 1
    assert get_dead_letter_count() < before

    with _get_connection() as conn:
        conn.execute("DELETE FROM pending_reports WHERE payload_json LIKE ?", (f"%{marker}%",))
        conn.commit()


def test_exposure_engine_db_fallback_filters_patched_versions():
    fake_cve_old = MagicMock(
        cve_id="CVE-2024-9999",
        app_name="TestApp",
        cvss_score=8.1,
        severity="HIGH",
        fixed_in_version="2.0.0",
        summary="Fixed in 2.0.0",
        cve_source="osv.dev",
    )
    fake_db = MagicMock()
    fake_db.query.return_value.filter.return_value.all.return_value = [fake_cve_old]

    with patch.object(exposure_engine, "sync_and_check_app_vulnerabilities", side_effect=RuntimeError("offline")):
        patched_results = exposure_engine.check_app_vulnerabilities("TestApp", "2.1.0", fake_db)
        vuln_results = exposure_engine.check_app_vulnerabilities("TestApp", "1.9.0", fake_db)

    assert patched_results == []
    assert len(vuln_results) == 1
    assert vuln_results[0]["cve_id"] == "CVE-2024-9999"


def test_system_metrics_handles_missing_psutil():
    old_avail = system.PSUTIL_AVAILABLE
    try:
        system.PSUTIL_AVAILABLE = False
        metrics = system.collect_system_metrics()
        assert metrics["ram_total_gb"] == 0.0
        assert metrics["uptime_seconds"] == 0
    finally:
        system.PSUTIL_AVAILABLE = old_avail
