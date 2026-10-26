import json
import sqlite3
import subprocess
from unittest.mock import patch, MagicMock
import pytest

from agent.queue import (
    enqueue_report,
    flush_queue,
    get_pending_count,
    get_dead_letter_count,
    MAX_QUEUE_ATTEMPTS,
    _get_connection,
)
from agent.commands.executor import dispatch_command
from agent.config import agent_config


@pytest.fixture(autouse=True)
def clean_queue_tables():
    """Ensure queue and dead letter tables are clean for testing."""
    with _get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM pending_reports")
        cursor.execute("DELETE FROM dead_letter_reports")
        conn.commit()
    yield
    with _get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("DELETE FROM pending_reports")
        cursor.execute("DELETE FROM dead_letter_reports")
        conn.commit()


def test_queue_enqueue_and_pending_count():
    """Verify safe enqueuing and counting of telemetry reports."""
    assert get_pending_count() == 0

    success = enqueue_report("telemetry", {"host": "TEST-PC", "status": "online"})
    assert success is True
    assert get_pending_count() == 1

    # Unserializable payload handled gracefully without raising
    class UnserializableObject:
        pass

    fail = enqueue_report("telemetry", {"bad_field": UnserializableObject()})
    assert fail is False
    assert get_pending_count() == 1


def test_queue_poison_pill_dead_lettering():
    """Verify that reports exceeding MAX_QUEUE_ATTEMPTS are migrated to the dead-letter queue."""
    # Temporarily mark agent enrolled
    original_device = agent_config.device_id
    agent_config.device_id = "test-device-guid"

    try:
        enqueue_report("telemetry", {"data": "poison_report"})
        assert get_pending_count() == 1
        assert get_dead_letter_count() == 0

        # Simulate reaching max attempts in database directly
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("UPDATE pending_reports SET attempts = ?", (MAX_QUEUE_ATTEMPTS,))
            conn.commit()

        # Flushing should now detect poison pill and move to dead-letter queue
        flushed = flush_queue()
        assert flushed == 0
        assert get_pending_count() == 0
        assert get_dead_letter_count() == 1
    finally:
        agent_config.device_id = original_device


def test_command_executor_timeout_handling():
    """Verify subprocess TimeoutExpired is captured and returns structured error."""
    with patch("subprocess.run", side_effect=subprocess.TimeoutExpired(cmd=["pnputil", "/scan-devices"], timeout=30)):
        with patch("platform.system", return_value="Windows"):
            success, result, log = dispatch_command("scan-drivers", {}, dry_run=False)
            assert success is False
            assert result.get("error") == "timeout"
            assert result.get("timeout_seconds") == 30
            assert "timed out" in log.lower()


def test_command_executor_missing_binary_handling():
    """Verify missing executable on PATH returns structured executable_not_found error."""
    with patch("subprocess.run", side_effect=FileNotFoundError("No such file or directory")):
        with patch("platform.system", return_value="Windows"):
            success, result, log = dispatch_command("upgrade-package", {"package_id": "Git.Git"}, dry_run=False)
            assert success is False
            assert result.get("error") == "executable_not_found"
            assert "winget" in log.lower()


def test_command_executor_permission_denied_handling():
    """Verify permission denial during command execution returns structured permission_denied error."""
    with patch("subprocess.run", side_effect=PermissionError("Administrator elevation required")):
        with patch("platform.system", return_value="Windows"):
            success, result, log = dispatch_command("enable-device", {"device_id": "PCI\\VEN_10DE"}, dry_run=False)
            assert success is False
            assert result.get("error") == "permission_denied"
            assert "permissions" in log.lower()


def test_command_executor_unknown_command_type():
    """Verify unknown command type returns structured error."""
    success, result, log = dispatch_command("arbitrary-malicious-action", {})
    assert success is False
    assert "unknown command type" in result.get("error", "").lower()
