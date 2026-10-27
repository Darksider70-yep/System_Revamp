import pytest
from fastapi.testclient import TestClient
from server.main import app
from server.app.core.config import settings

client = TestClient(app)


def test_sso_public_configuration():
    resp = client.get("/api/v2/auth/sso/config")
    assert resp.status_code == 200
    data = resp.json()
    assert "enabled" in data
    assert "provider" in data
    assert "provider_display_name" in data
    assert data["authorization_endpoint"] == "/api/v2/auth/sso/authorize"


def test_sso_authorization_redirect():
    resp = client.get("/api/v2/auth/sso/authorize")
    assert resp.status_code == 200
    data = resp.json()
    assert "authorization_url" in data
    assert "state" in data
    assert "client_id=" in data["authorization_url"]


def test_sso_callback_and_role_mapping():
    # 1. Initiate authorization to get valid state
    auth_resp = client.get("/api/v2/auth/sso/authorize")
    state = auth_resp.json()["state"]

    # 2. Simulate IdP callback with SecOps claims
    mock_claims = {
        "sub": "oidc_secops_user_999",
        "email": "secops.director@enterprise.domain",
        "name": "SecOps Director",
        "groups": ["secops-admins"],
    }

    callback_resp = client.post(
        "/api/v2/auth/sso/callback",
        json={
            "code": "auth_code_mock_123",
            "state": state,
            "claims": mock_claims,
        },
    )
    assert callback_resp.status_code == 200
    token_data = callback_resp.json()
    assert "access_token" in token_data
    assert token_data["token_type"] == "bearer"
    assert token_data["user"]["email"] == "secops.director@enterprise.domain"
    # Should resolve to SuperAdmin based on secops-admins group
    assert token_data["user"]["role"] == "SuperAdmin"


def test_scim_unauthorized_access():
    resp = client.get("/api/v2/scim/v2/Users")
    assert resp.status_code == 401
    assert "Unauthorized" in resp.json()["detail"]


def test_scim_user_provisioning_and_lifecycle():
    scim_token = settings.SCIM_BEARER_TOKEN
    headers = {"Authorization": f"Bearer {scim_token}"}

    # 1. Provision new user via SCIM POST
    new_user_payload = {
        "schemas": ["urn:ietf:params:scim:schemas:core:2.0:User"],
        "userName": "lab.tech.42@university.edu",
        "name": {
            "formatted": "Lab Technician 42",
            "givenName": "Lab",
            "familyName": "Technician",
        },
        "emails": [{"value": "lab.tech.42@university.edu", "primary": True}],
        "roles": [{"value": "LabAdmin"}],
        "active": True,
    }

    create_resp = client.post("/api/v2/scim/v2/Users", json=new_user_payload, headers=headers)
    assert create_resp.status_code == 201
    user_resource = create_resp.json()
    user_id = user_resource["id"]
    assert user_resource["userName"] == "lab.tech.42@university.edu"
    assert user_resource["active"] is True

    # 2. Retrieve user by ID
    get_resp = client.get(f"/api/v2/scim/v2/Users/{user_id}", headers=headers)
    assert get_resp.status_code == 200
    assert get_resp.json()["id"] == user_id

    # 3. Patch user (deactivation on employee departure)
    patch_payload = {
        "schemas": ["urn:ietf:params:scim:api:messages:2.0:PatchOp"],
        "Operations": [
            {"op": "replace", "path": "active", "value": False}
        ],
    }
    patch_resp = client.patch(f"/api/v2/scim/v2/Users/{user_id}", json=patch_payload, headers=headers)
    assert patch_resp.status_code == 200
    assert patch_resp.json()["active"] is False

    # 4. List users with filter
    list_resp = client.get('/api/v2/scim/v2/Users?filter=userName eq "lab.tech.42@university.edu"', headers=headers)
    assert list_resp.status_code == 200
    list_data = list_resp.json()
    assert list_data["totalResults"] >= 1
    assert any(u["id"] == user_id for u in list_data["Resources"])


def test_device_attestation_enrollment():
    # Test enrollment with TPM / hardware public key attestation
    mock_public_key = "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA...\n-----END PUBLIC KEY-----"
    enroll_payload = {
        "enrollment_token": "srt_lab_deployment",
        "hostname": "CAD-LAB-STATION-01",
        "os_name": "Windows 11 Enterprise",
        "os_version": "10.0.22631 (23H2)",
        "ip_address": "10.140.22.45",
        "agent_version": "2.0.0",
        "device_public_key": mock_public_key,
        "tpm_attested": True,
    }

    enroll_resp = client.post("/api/v2/agent/enroll", json=enroll_payload)
    assert enroll_resp.status_code == 200
    data = enroll_resp.json()
    assert "device_id" in data
    assert "device_token" in data
