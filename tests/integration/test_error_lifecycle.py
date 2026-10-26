import pytest
from fastapi.testclient import TestClient

from server.main import app, seed_initial_admin
from server.app.core.database import init_db

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_database():
    init_db()
    seed_initial_admin()


def test_auth_failure_error_envelope():
    """Verify that failed authentication returns the standardized error envelope with correlation ID."""
    res = client.post(
        "/api/v2/auth/login",
        json={"email": "admin@systemrevamp.local", "password": "DefinitelyWrongPassword123!"},
    )
    assert res.status_code == 401
    body = res.json()
    assert "detail" in body
    assert "error" in body
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert "X-Request-ID" in res.headers
    assert res.headers["X-Request-ID"] == body["error"]["request_id"]
    assert "X-Response-Time-Ms" in res.headers


def test_invalid_enrollment_token_error_envelope():
    """Verify that agent enrollment with an invalid token returns 401 error envelope."""
    res = client.post(
        "/api/v2/agent/enroll",
        json={
            "enrollment_token": "sr_enroll_fake_token_1234567890abcdef",
            "hostname": "MALICIOUS-WKS",
            "os_name": "Windows",
            "os_version": "11",
            "ip_address": "10.0.0.99",
            "agent_version": "2.0.0",
        },
    )
    assert res.status_code == 401
    body = res.json()
    assert "Invalid or revoked enrollment token" in body["detail"]
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert "X-Request-ID" in res.headers


def test_device_not_found_error_envelope():
    """Verify that requesting a non-existent device returns 404 with correlation ID."""
    # First get admin token
    login_resp = client.post(
        "/api/v2/auth/login",
        json={"email": "admin@systemrevamp.local", "password": "Admin@123456"},
    )
    admin_token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    res = client.get("/api/v2/admin/devices/non-existent-guid-9999", headers=headers)
    assert res.status_code == 404
    body = res.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert body["detail"] == "Device not found"
    assert "X-Request-ID" in res.headers


def test_validation_error_envelope_on_missing_fields():
    """Verify that sending missing fields to agent endpoints returns 422 with field breakdowns."""
    res = client.post("/api/v2/agent/enroll", json={"hostname": "ONLY-HOSTNAME"})
    assert res.status_code == 422
    body = res.json()
    assert body["error"]["code"] == "VALIDATION_ERROR"
    fields = body["error"]["details"]["fields"]
    field_names = [f["field"] for f in fields]
    assert any("enrollment_token" in f for f in field_names)
    assert "X-Request-ID" in res.headers


def test_invalid_device_token_on_heartbeat():
    """Verify that invalid device token on agent heartbeat receives 401."""
    res = client.post(
        "/api/v2/agent/heartbeat",
        json={"device_id": "random-device", "ip_address": "127.0.0.1"},
        headers={"X-Device-Token": "sr_dev_invalid_tampered_token"},
    )
    assert res.status_code == 401
    body = res.json()
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert "X-Request-ID" in res.headers
