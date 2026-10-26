import pytest
from fastapi.testclient import TestClient
from server.main import app
from server.app.core.database import SessionLocal
from server.app.models.models import Organization, Site, Lab, Device, AdminUser
from server.app.auth.password import hash_password
from server.app.auth.jwt_handler import create_access_token

client = TestClient(app)


@pytest.fixture(scope="module")
def tenant_fixture():
    db = SessionLocal()
    try:
        # Create Org A
        org_a = Organization(name="Enterprise Tenant Alpha")
        db.add(org_a)
        db.flush()

        site_a = Site(org_id=org_a.id, name="Alpha HQ", location="Floor 1")
        db.add(site_a)
        db.flush()

        lab_a = Lab(site_id=site_a.id, name="Alpha Workstation Lab", network_subnet="10.10.1.0/24")
        db.add(lab_a)
        db.flush()

        device_a = Device(
            lab_id=lab_a.id,
            hostname="ALPHA-WKS-01",
            ip_address="10.10.1.50",
            os_name="Windows 11",
            agent_version="2.0.0",
            device_token_hash="hash_alpha_dev_01",
        )
        db.add(device_a)

        admin_a = AdminUser(
            org_id=org_a.id,
            email="admin@alpha.enterprise",
            name="Alpha Org Admin",
            password_hash=hash_password("AlphaPass@123"),
            role="OrgAdmin",
            is_active=True,
        )
        db.add(admin_a)

        # Create Org B
        org_b = Organization(name="Enterprise Tenant Beta")
        db.add(org_b)
        db.flush()

        site_b = Site(org_id=org_b.id, name="Beta Branch", location="Floor 2")
        db.add(site_b)
        db.flush()

        lab_b = Lab(site_id=site_b.id, name="Beta Workstation Lab", network_subnet="10.20.1.0/24")
        db.add(lab_b)
        db.flush()

        device_b = Device(
            lab_id=lab_b.id,
            hostname="BETA-WKS-01",
            ip_address="10.20.1.50",
            os_name="Windows 11",
            agent_version="2.0.0",
            device_token_hash="hash_beta_dev_01",
        )
        db.add(device_b)

        admin_b = AdminUser(
            org_id=org_b.id,
            email="admin@beta.enterprise",
            name="Beta Org Admin",
            password_hash=hash_password("BetaPass@123"),
            role="OrgAdmin",
            is_active=True,
        )
        db.add(admin_b)
        db.commit()

        # Generate auth tokens
        token_a = create_access_token(data={"sub": admin_a.id, "role": admin_a.role, "org_id": org_a.id})
        token_b = create_access_token(data={"sub": admin_b.id, "role": admin_b.role, "org_id": org_b.id})

        return {
            "org_a_id": org_a.id,
            "site_a_id": site_a.id,
            "lab_a_id": lab_a.id,
            "device_a_id": device_a.id,
            "headers_a": {"Authorization": f"Bearer {token_a}"},
            "org_b_id": org_b.id,
            "site_b_id": site_b.id,
            "lab_b_id": lab_b.id,
            "device_b_id": device_b.id,
            "headers_b": {"Authorization": f"Bearer {token_b}"},
        }
    finally:
        db.close()


def test_device_detail_tenant_isolation(tenant_fixture):
    """Verify that Tenant A cannot inspect devices belonging to Tenant B."""
    headers_a = tenant_fixture["headers_a"]
    device_b_id = tenant_fixture["device_b_id"]

    res = client.get(f"/api/v2/admin/devices/{device_b_id}", headers=headers_a)
    assert res.status_code == 403
    body = res.json()
    assert "another organization" in body["detail"].lower()
    assert body["error"]["code"] == "FORBIDDEN"

    # Tenant A inspecting own device succeeds
    device_a_id = tenant_fixture["device_a_id"]
    res_own = client.get(f"/api/v2/admin/devices/{device_a_id}", headers=headers_a)
    assert res_own.status_code == 200
    assert res_own.json()["id"] == device_a_id


def test_lab_creation_cross_tenant_rejected(tenant_fixture):
    """Verify that Tenant A cannot create a lab attached to Tenant B's site."""
    headers_a = tenant_fixture["headers_a"]
    site_b_id = tenant_fixture["site_b_id"]

    res = client.post(
        "/api/v2/admin/labs",
        json={"site_id": site_b_id, "name": "Unauthorized Intrusion Lab"},
        headers=headers_a,
    )
    assert res.status_code == 403
    body = res.json()
    assert "another organization" in body["detail"].lower()


def test_command_queue_tenant_isolation(tenant_fixture):
    """Verify that Tenant A cannot dispatch commands to Tenant B's devices or labs."""
    headers_a = tenant_fixture["headers_a"]
    device_b_id = tenant_fixture["device_b_id"]
    lab_b_id = tenant_fixture["lab_b_id"]

    # Target device from another tenant
    res_dev = client.post(
        "/api/v2/commands/queue",
        json={
            "target_type": "device",
            "target_id": device_b_id,
            "command_type": "rescan",
            "params": {},
            "dry_run": True,
        },
        headers=headers_a,
    )
    assert res_dev.status_code == 403
    assert "another organization" in res_dev.json()["detail"].lower()

    # Target lab from another tenant
    res_lab = client.post(
        "/api/v2/commands/queue",
        json={
            "target_type": "lab",
            "target_id": lab_b_id,
            "command_type": "rescan",
            "params": {},
            "dry_run": True,
        },
        headers=headers_a,
    )
    assert res_lab.status_code == 403
    assert "another organization" in res_lab.json()["detail"].lower()


def test_unauthenticated_request_envelope():
    """Verify that unauthenticated API calls receive structured 401 error envelope."""
    res = client.get("/api/v2/admin/fleet/overview")
    assert res.status_code == 401
    body = res.json()
    assert body["error"]["code"] == "UNAUTHORIZED"
    assert "X-Request-ID" in res.headers
