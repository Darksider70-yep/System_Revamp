import json
import pytest
from fastapi.testclient import TestClient
from server.main import app
from server.app.models.models import AdminUser, SecurityIncident
from server.app.core.database import SessionLocal
from server.app.services.webhook_dispatcher import compute_webhook_signature

client = TestClient(app)


@pytest.fixture
def superadmin_token():
    # Login as SuperAdmin
    resp = client.post("/api/v2/auth/login", json={"email": "admin@systemrevamp.local", "password": "Admin@123456"})
    if resp.status_code == 200:
        return resp.json()["access_token"]
    # Fallback to dev setup
    setup_resp = client.post("/api/v2/auth/setup", json={
        "org_name": "SIEM Test Org",
        "admin_email": "admin@systemrevamp.local",
        "admin_password": "Admin@123456",
        "admin_name": "Fleet Admin",
    })
    return setup_resp.json()["access_token"]


def test_incident_reporting_and_listing(superadmin_token):
    headers = {"Authorization": f"Bearer {superadmin_token}"}

    incident_payload = {
        "incident_type": "canary_breach",
        "severity": "CRITICAL",
        "title": "Decoy Honeypot Compromised by Ransomware",
        "description": "Suspicious encryption activity detected on _00_payroll_records.xlsx",
        "culprit_process_name": "wannacry_variant.exe",
        "culprit_pid": 9876,
        "entropy": 7.92,
        "decoy_file": "_00_payroll_records.xlsx",
        "is_contained": True,
        "raw_details": {"sector": "Downloads", "hash": "abcd1234ef5678"},
    }

    # 1. Verify unauthenticated submission is rejected (Zero-Trust verification)
    unauth_resp = client.post("/api/v2/siem/incidents", json=incident_payload)
    assert unauth_resp.status_code == 401

    # 2. Report a new Canary Breach Incident as authenticated SOC admin
    report_resp = client.post("/api/v2/siem/incidents", json=incident_payload, headers=headers)
    assert report_resp.status_code == 201
    inc_data = report_resp.json()
    assert inc_data["status"] == "incident_recorded"
    assert "incident_id" in inc_data

    # 2. List incidents
    list_resp = client.get("/api/v2/siem/incidents", headers=headers)
    assert list_resp.status_code == 200
    incidents = list_resp.json()["incidents"]
    assert len(incidents) >= 1
    matched = next((i for i in incidents if i["id"] == inc_data["incident_id"]), None)
    assert matched is not None
    assert matched["culprit_process_name"] == "wannacry_variant.exe"
    assert matched["entropy"] == 7.92
    assert matched["is_contained"] is True


def test_siem_cef_export(superadmin_token):
    headers = {"Authorization": f"Bearer {superadmin_token}"}
    resp = client.get("/api/v2/siem/export/cef", headers=headers)
    assert resp.status_code == 200
    assert "text/plain" in resp.headers["content-type"]
    text = resp.text
    assert "CEF:0|System Revamp|Enterprise Endpoint Defense|2.0.0|" in text
    assert "cs1Label=CulpritProcess" in text
    assert "cf1Label=ShannonEntropy" in text


def test_siem_syslog_export(superadmin_token):
    headers = {"Authorization": f"Bearer {superadmin_token}"}
    resp = client.get("/api/v2/siem/export/syslog", headers=headers)
    assert resp.status_code == 200
    text = resp.text
    # RFC-5424 structured syslog PRI tag and SD-ELEMENT
    assert "<13" in text
    assert "SystemRevamp" in text
    assert "[threatIntel@41123" in text


def test_siem_splunk_hec_export(superadmin_token):
    headers = {"Authorization": f"Bearer {superadmin_token}"}
    resp = client.get("/api/v2/siem/export/splunk", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "events" in data
    assert data["count"] >= 1
    event_entry = data["events"][0]
    assert "sourcetype" in event_entry
    assert event_entry["sourcetype"] == "systemrevamp:threat:incident"
    assert "event" in event_entry


def test_stix_21_threat_bundle_export(superadmin_token):
    headers = {"Authorization": f"Bearer {superadmin_token}"}
    resp = client.get("/api/v2/siem/export/stix", headers=headers)
    assert resp.status_code == 200
    bundle = resp.json()
    assert bundle["type"] == "bundle"
    assert bundle["id"].startswith("bundle--")
    assert "objects" in bundle
    assert len(bundle["objects"]) >= 1

    # Check for STIX Domain Objects
    obj_types = [obj["type"] for obj in bundle["objects"]]
    assert "identity" in obj_types
    assert "indicator" in obj_types
    assert "malware" in obj_types
    assert "relationship" in obj_types


def test_hmac_webhook_signature_calculation():
    payload = '{"event":"threat.canary_breach","incident_id":"123"}'
    secret = "whsec_super_secret_test_key_2026"
    ts = 1761619200
    sig = compute_webhook_signature(payload, secret, ts)
    assert sig.startswith("t=1761619200,v1=")
    assert len(sig.split("v1=")[1]) == 64


def test_webhook_crud_and_ping(superadmin_token):
    headers = {"Authorization": f"Bearer {superadmin_token}"}

    # 1. Register Webhook
    create_payload = {
        "name": "SecOps Splunk Channel",
        "target_url": "https://httpbin.org/post",
        "secret_key": "whsec_test_secret_key_12345",
        "events": ["threat.canary_breach"],
    }
    create_resp = client.post("/api/v2/siem/webhooks", json=create_payload, headers=headers)
    assert create_resp.status_code == 201
    wh_data = create_resp.json()
    wh_id = wh_data["id"]
    assert wh_data["name"] == "SecOps Splunk Channel"

    # 2. List Webhooks
    list_resp = client.get("/api/v2/siem/webhooks", headers=headers)
    assert list_resp.status_code == 200
    assert any(w["id"] == wh_id for w in list_resp.json())

    # 3. Delete Webhook
    del_resp = client.delete(f"/api/v2/siem/webhooks/{wh_id}", headers=headers)
    assert del_resp.status_code == 204


def test_device_token_incident_reporting():
    import hashlib
    from server.app.models.models import Device, Organization, Site, Lab

    db = SessionLocal()
    org = db.query(Organization).first()
    if not org:
        org = Organization(name="Default SOC Org", slug="default-soc")
        db.add(org)
        db.commit()

    site = db.query(Site).filter(Site.org_id == org.id).first()
    if not site:
        site = Site(org_id=org.id, name="SOC HQ Site")
        db.add(site)
        db.commit()

    lab = db.query(Lab).filter(Lab.site_id == site.id).first()
    if not lab:
        lab = Lab(site_id=site.id, name="SOC Threat Lab")
        db.add(lab)
        db.commit()

    raw_token = "srd_endpoint_test_token_9999"
    token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
    dev = Device(
        lab_id=lab.id,
        hostname="WS-CANARY-01",
        ip_address="192.168.10.45",
        os_name="Windows 11 Enterprise",
        os_version="10.0.26100",
        device_token_hash=token_hash,
        is_enrolled=True,
    )
    db.add(dev)
    db.commit()
    db.refresh(dev)

    dev_headers = {"X-Device-Token": raw_token}
    incident_payload = {
        "incident_type": "canary_breach",
        "severity": "CRITICAL",
        "title": "Decoy Folder Tamper Detected by Rust Canary Guard",
        "culprit_process_name": "mimikatz.exe",
        "culprit_pid": 1337,
        "entropy": 8.0,
        "decoy_file": "C:\\Windows\\System32\\canary\\passwords.docx",
        "is_contained": True,
    }
    resp = client.post("/api/v2/siem/incidents", json=incident_payload, headers=dev_headers)
    assert resp.status_code == 201
    assert resp.json()["status"] == "incident_recorded"
    db.close()


