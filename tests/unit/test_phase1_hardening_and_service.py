import os
import platform
import tempfile
from pathlib import Path
import pytest

from agent.security.hardening import (
    apply_installation_acls,
    protect_sensitive_file,
    calculate_file_sha256,
    verify_authenticode_signature,
)
from agent.service import (
    query_service_status,
    SERVICE_NAME,
    SERVICE_DISPLAY_NAME,
    SERVICE_DESCRIPTION,
)


def test_hardening_sha256_calculation():
    with tempfile.NamedTemporaryFile("wb", delete=False) as f:
        f.write(b"System Revamp Hardening Test 2026")
        temp_file = f.name

    try:
        h = calculate_file_sha256(temp_file)
        assert h is not None
        assert len(h) == 64
        # Empty / non-existent file check
        assert calculate_file_sha256("non_existent_file_xyz_123.exe") is None
    finally:
        if os.path.exists(temp_file):
            os.remove(temp_file)


def test_hardening_apply_acls():
    temp_dir = tempfile.mkdtemp(prefix="sysrevamp_acl_test_")
    try:
        # Should succeed or return boolean safely without raising unhandled exceptions
        res = apply_installation_acls(temp_dir)
        assert isinstance(res, bool)
    finally:
        try:
            os.rmdir(temp_dir)
        except Exception:
            pass


def test_hardening_protect_sensitive_file():
    with tempfile.NamedTemporaryFile("w", delete=False) as f:
        f.write('{"test": true}')
        temp_file = f.name

    try:
        res = protect_sensitive_file(temp_file)
        assert isinstance(res, bool)
    finally:
        if os.path.exists(temp_file):
            os.remove(temp_file)


def test_authenticode_signature_verification():
    # Test with python.exe or cmd.exe
    if platform.system() == "Windows":
        cmd_path = os.path.join(os.environ.get("SystemRoot", "C:\\Windows"), "System32", "cmd.exe")
        if os.path.exists(cmd_path):
            sig_info = verify_authenticode_signature(cmd_path)
            assert isinstance(sig_info, dict)
            assert "status" in sig_info
            assert "is_valid" in sig_info
            assert sig_info["status"] in ("Valid", "Unknown", "NotSigned", "HashMismatch")


def test_agent_service_definitions_and_query():
    assert SERVICE_NAME == "SystemRevampAgent"
    assert "Enterprise Fleet Agent" in SERVICE_DISPLAY_NAME
    assert len(SERVICE_DESCRIPTION) > 10

    status = query_service_status()
    valid_states = ["RUNNING", "STOPPED", "START_PENDING", "STOP_PENDING", "NOT_INSTALLED", "UNSUPPORTED", "UNKNOWN", "ERROR"]
    assert status in valid_states, f"Unexpected service state: {status}"
