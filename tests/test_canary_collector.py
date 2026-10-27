import hashlib
import json
import os
import tempfile
from pathlib import Path
from unittest.mock import patch, MagicMock

import pytest

from agent.collectors.canary import (
    calculate_sha256,
    collect_canary_status,
    discover_fallback_canaries,
    is_canary_daemon_running,
    read_recent_canary_events,
)


@pytest.fixture
def temp_canary_env(tmp_path):
    """Sets up a mock environment with a temporary canary manifest and files."""
    manifest_file = tmp_path / "canary_manifest.json"
    event_log = tmp_path / "canary_events.jsonl"

    decoy_file_1 = tmp_path / "_00_test_passwords.kdbx"
    decoy_file_1.write_bytes(b"KDBX-V4-SYSREVAMP-CANARY-TOKEN-TEST1")

    decoy_file_2 = tmp_path / "_00_test_payroll.xlsx"
    decoy_file_2.write_bytes(b"PK-SYSREVAMP-CANARY-PAYROLL-TEST2")

    hash_1 = hashlib.sha256(b"KDBX-V4-SYSREVAMP-CANARY-TOKEN-TEST1").hexdigest()
    hash_2 = hashlib.sha256(b"PK-SYSREVAMP-CANARY-PAYROLL-TEST2").hexdigest()

    manifest_data = [
        {
            "id": "canary-test1",
            "filename": "_00_test_passwords.kdbx",
            "path": str(decoy_file_1),
            "tier": "OuterRansomware",
            "expected_sha256": hash_1,
            "original_size": len(b"KDBX-V4-SYSREVAMP-CANARY-TOKEN-TEST1"),
            "created_at": "2026-10-28T00:00:00Z",
        },
        {
            "id": "canary-test2",
            "filename": "_00_test_payroll.xlsx",
            "path": str(decoy_file_2),
            "tier": "OuterRansomware",
            "expected_sha256": hash_2,
            "original_size": len(b"PK-SYSREVAMP-CANARY-PAYROLL-TEST2"),
            "created_at": "2026-10-28T00:00:00Z",
        },
    ]

    manifest_file.write_text(json.dumps(manifest_data), encoding="utf-8")

    return {
        "manifest_path": manifest_file,
        "event_log_path": event_log,
        "decoy_1": decoy_file_1,
        "decoy_2": decoy_file_2,
        "hash_1": hash_1,
        "hash_2": hash_2,
    }


def test_calculate_sha256(tmp_path):
    test_file = tmp_path / "test.bin"
    test_content = b"System Revamp Tripwire Integrity Test"
    test_file.write_bytes(test_content)

    expected = hashlib.sha256(test_content).hexdigest()
    actual = calculate_sha256(test_file)
    assert actual == expected

    # Non-existent file returns None safely
    assert calculate_sha256(tmp_path / "non_existent.bin") is None


def test_collect_canary_status_intact(temp_canary_env):
    with patch("agent.collectors.canary.get_manifest_path", return_value=temp_canary_env["manifest_path"]):
        with patch("agent.collectors.canary.get_fallback_log_path", return_value=temp_canary_env["event_log_path"]):
            with patch("agent.collectors.canary.is_canary_daemon_running", return_value=True):
                result = collect_canary_status()

    assert result["status"] == "intact"
    assert result["daemon_running"] is True
    assert result["total_canaries"] == 2
    assert result["intact_canaries"] == 2
    assert result["compromised_canaries"] == 0
    assert result["breach_detected"] is False
    assert len(result["details"]) == 2
    assert result["details"][0]["status"] == "intact"
    assert result["details"][1]["status"] == "intact"


def test_collect_canary_status_modified_breach(temp_canary_env):
    # Tamper with decoy 1 (simulating ransomware encryption or unauthorized write)
    temp_canary_env["decoy_1"].write_bytes(b"LOCKED_ENCRYPTED_BY_MALWARE_PAYLOAD")

    with patch("agent.collectors.canary.get_manifest_path", return_value=temp_canary_env["manifest_path"]):
        with patch("agent.collectors.canary.get_fallback_log_path", return_value=temp_canary_env["event_log_path"]):
            result = collect_canary_status()

    assert result["status"] == "compromised"
    assert result["breach_detected"] is True
    assert result["intact_canaries"] == 1
    assert result["compromised_canaries"] == 1

    detail_1 = next(d for d in result["details"] if d["filename"] == "_00_test_passwords.kdbx")
    assert detail_1["status"] == "modified"


def test_collect_canary_status_missing_file_breach(temp_canary_env):
    # Delete decoy 2 (simulating attacker wiper or deletion)
    temp_canary_env["decoy_2"].unlink()

    with patch("agent.collectors.canary.get_manifest_path", return_value=temp_canary_env["manifest_path"]):
        with patch("agent.collectors.canary.get_fallback_log_path", return_value=temp_canary_env["event_log_path"]):
            result = collect_canary_status()

    assert result["status"] == "compromised"
    assert result["breach_detected"] is True
    detail_2 = next(d for d in result["details"] if d["filename"] == "_00_test_payroll.xlsx")
    assert detail_2["status"] == "missing"


def test_collect_canary_status_not_deployed(tmp_path):
    missing_manifest = tmp_path / "does_not_exist.json"
    with patch("agent.collectors.canary.get_manifest_path", return_value=missing_manifest):
        with patch("agent.collectors.canary.discover_fallback_canaries", return_value=[]):
            result = collect_canary_status()

    assert result["status"] == "not_deployed"
    assert result["total_canaries"] == 0
    assert result["breach_detected"] is False


def test_collect_canary_status_corrupted_manifest_fallback(tmp_path):
    corrupt_manifest = tmp_path / "corrupt_manifest.json"
    corrupt_manifest.write_text("{ THIS IS NOT VALID JSON ...", encoding="utf-8")

    mock_fallback_traps = [
        {
            "id": "canary-fallback",
            "filename": "_00_discovered.kdbx",
            "path": str(tmp_path / "_00_discovered.kdbx"),
            "tier": "OuterRansomware",
            "expected_hash": "abc",
            "current_hash": "abc",
        }
    ]

    with patch("agent.collectors.canary.get_manifest_path", return_value=corrupt_manifest):
        with patch("agent.collectors.canary.discover_fallback_canaries", return_value=mock_fallback_traps):
            result = collect_canary_status()

    # Must not crash, and should activate fallback discovery
    assert result["is_fallback_discovery"] is True
    assert result["total_canaries"] == 1


def test_read_recent_canary_events(tmp_path):
    log_file = tmp_path / "canary_events.jsonl"
    event1 = {"type": "CanaryBreached", "incident": {"canary_id": "c1", "event_kind": "Modified"}}
    event2 = {"type": "CanaryBreached", "incident": {"canary_id": "c2", "event_kind": "Encrypted"}}

    log_file.write_text(f"{json.dumps(event1)}\n{json.dumps(event2)}\n", encoding="utf-8")

    with patch("agent.collectors.canary.get_fallback_log_path", return_value=log_file):
        events = read_recent_canary_events(limit=5)

    assert len(events) == 2
    # Reversed order: most recent first
    assert events[0]["incident"]["canary_id"] == "c2"
    assert events[1]["incident"]["canary_id"] == "c1"


def test_is_canary_daemon_running():
    # Test when psutil finds the process
    mock_proc = MagicMock()
    mock_proc.info = {"name": "canary-guard.exe"}
    with patch("psutil.process_iter", return_value=[mock_proc]):
        assert is_canary_daemon_running() is True

    # Test when psutil does not find the process and tasklist fails
    with patch("psutil.process_iter", return_value=[]):
        with patch("subprocess.check_output", side_effect=Exception("command failed")):
            assert is_canary_daemon_running() is False


def test_ensure_canary_daemon_active(tmp_path):
    from agent.collectors.canary import ensure_canary_daemon_active

    # When already running
    with patch("agent.collectors.canary.is_canary_daemon_running", return_value=True):
        res = ensure_canary_daemon_active()
        assert res["running"] is True
        assert res["spawned"] is False

    # When not running and binary not found
    with patch("agent.collectors.canary.is_canary_daemon_running", return_value=False):
        with patch("agent.collectors.canary.find_canary_guard_binary", return_value=None):
            res = ensure_canary_daemon_active()
            assert res["running"] is False
            assert "error" in res

    # When not running and binary found, successful spawn
    fake_bin = tmp_path / "canary-guard.exe"
    fake_bin.write_bytes(b"MZ_BINARY")
    mock_popen = MagicMock()
    mock_popen.pid = 4321
    with patch("agent.collectors.canary.is_canary_daemon_running", return_value=False):
        with patch("agent.collectors.canary.find_canary_guard_binary", return_value=fake_bin):
            with patch("subprocess.Popen", return_value=mock_popen):
                res = ensure_canary_daemon_active(auto_contain=True)
                assert res["running"] is True
                assert res["spawned"] is True
                assert res["pid"] == 4321

