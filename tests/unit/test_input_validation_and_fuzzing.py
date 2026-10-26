import io
import zipfile
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from server.main import app
from server.app.core.database import SessionLocal
from server.app.models.models import AdminUser
from server.app.auth.jwt_handler import create_access_token
from server.app.api.commands_api import sanitize_parameter_value

client = TestClient(app)


@pytest.fixture(scope="module")
def super_admin_auth():
    db = SessionLocal()
    try:
        admin = db.query(AdminUser).filter(AdminUser.role == "SuperAdmin").first()
        token = create_access_token(data={"sub": admin.id, "role": admin.role, "org_id": admin.org_id})
        return {"Authorization": f"Bearer {token}"}
    finally:
        db.close()


def test_shell_injection_sanitization():
    """Verify that all dangerous shell metacharacters and chaining patterns are strictly blocked."""
    dangerous_payloads = [
        "OpenJS.NodeJS; rm -rf /",
        "Git.Git | powershell -c calc",
        "Python.Python `whoami`",
        "Python.Python $(id)",
        "App.Name > C:\\pwned.txt",
        "App.Name < C:\\payload.txt",
        "ValidPackage && del /f /q C:\\*",
        "Package\nmalicious_command",
        "Package\rmalicious_command",
    ]

    for payload in dangerous_payloads:
        with pytest.raises(HTTPException) as exc_info:
            sanitize_parameter_value(payload)
        assert exc_info.value.status_code == 400
        assert "illegal shell metacharacters" in exc_info.value.detail


def test_command_queue_nonexistent_target_validation(super_admin_auth):
    """Verify that queueing a command on a non-existent device or lab returns 404."""
    # Non-existent device
    res_dev = client.post(
        "/api/v2/commands/queue",
        json={
            "target_type": "device",
            "target_id": "non-existent-device-guid-0000",
            "command_type": "rescan",
            "params": {},
            "dry_run": True,
        },
        headers=super_admin_auth,
    )
    assert res_dev.status_code == 404
    body_dev = res_dev.json()
    assert "does not exist" in body_dev["detail"]

    # Non-existent lab
    res_lab = client.post(
        "/api/v2/commands/queue",
        json={
            "target_type": "lab",
            "target_id": "non-existent-lab-guid-0000",
            "command_type": "rescan",
            "params": {},
            "dry_run": True,
        },
        headers=super_admin_auth,
    )
    assert res_lab.status_code == 404
    body_lab = res_lab.json()
    assert "does not exist" in body_lab["detail"]


def test_zip_slip_path_traversal_prevention(super_admin_auth):
    """Verify that ZIP archives attempting path traversal (Zip Slip) are rejected."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("../../etc/passwd", "root:x:0:0:root:/root:/bin/bash")
        zf.writestr("manifest.json", "{}")
        zf.writestr("signature.sig", "dummy_sig")

    buf.seek(0)
    files = {"bundle_file": ("exploit_bundle.zip", buf.getvalue(), "application/zip")}
    res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=super_admin_auth)
    assert res.status_code == 400
    assert "path traversal" in res.json()["detail"].lower()


def test_malformed_pydantic_payload_returns_structured_422(super_admin_auth):
    """Verify that malformed requests return RFC 7807 structured 422 error response."""
    # Sending invalid data type for expires_days (string instead of integer)
    res = client.post(
        "/api/v2/admin/enrollment-tokens",
        json={"name": "Test", "expires_days": "not_an_integer"},
        headers=super_admin_auth,
    )
    assert res.status_code == 422
    body = res.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    assert any("expires_days" in str(f) for f in body["error"]["details"]["fields"])
