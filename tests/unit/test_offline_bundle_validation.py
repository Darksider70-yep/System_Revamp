import io
import json
import zipfile
import pytest
from fastapi.testclient import TestClient

from server.main import app
from server.app.core.database import SessionLocal
from server.app.models.models import AdminUser
from server.app.auth.jwt_handler import create_access_token
from server.app.api.offline_api import sign_payload

client = TestClient(app)


@pytest.fixture(scope="module")
def admin_auth():
    db = SessionLocal()
    try:
        admin = db.query(AdminUser).filter(AdminUser.role == "SuperAdmin").first()
        token = create_access_token(data={"sub": admin.id, "role": admin.role, "org_id": admin.org_id})
        return {"Authorization": f"Bearer {token}"}
    finally:
        db.close()


def test_corrupted_zip_file_rejected(admin_auth):
    """Verify that uploading random non-zip bytes returns 400."""
    files = {"bundle_file": ("corrupt.zip", b"NOT_A_ZIP_FILE_AT_ALL_GARBAGE_BYTES", "application/zip")}
    res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=admin_auth)
    assert res.status_code == 400
    assert "not a valid zip archive" in res.json()["detail"].lower()


def test_missing_manifest_rejected(admin_auth):
    """Verify that bundle missing manifest.json is rejected with 400."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("signature.sig", "dummy_sig")
    buf.seek(0)

    files = {"bundle_file": ("no_manifest.zip", buf.getvalue(), "application/zip")}
    res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=admin_auth)
    assert res.status_code == 400
    assert "missing manifest" in res.json()["detail"].lower()


def test_missing_signature_rejected(admin_auth):
    """Verify that bundle missing signature.sig is rejected with 400."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("manifest.json", "{}")
    buf.seek(0)

    files = {"bundle_file": ("no_sig.zip", buf.getvalue(), "application/zip")}
    res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=admin_auth)
    assert res.status_code == 400
    assert "missing manifest or signature" in res.json()["detail"].lower()


def test_tampered_bundle_signature_rejected(admin_auth):
    """Verify that bundle with mismatched signature is rejected with 403."""
    buf = io.BytesIO()
    manifest_bytes = json.dumps({"vulnerabilities": []}).encode("utf-8")
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("manifest.json", manifest_bytes)
        zf.writestr("signature.sig", "0" * 64)  # Invalid signature
    buf.seek(0)

    files = {"bundle_file": ("tampered.zip", buf.getvalue(), "application/zip")}
    res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=admin_auth)
    assert res.status_code == 403
    assert "verification failed" in res.json()["detail"].lower()


def test_malformed_json_manifest_rejected(admin_auth):
    """Verify that bundle with syntactically corrupt JSON manifest is rejected with 400."""
    buf = io.BytesIO()
    corrupt_manifest = b"{ this is definitely not valid json : [[["
    valid_sig_for_corrupt = sign_payload(corrupt_manifest)

    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("manifest.json", corrupt_manifest)
        zf.writestr("signature.sig", valid_sig_for_corrupt)
    buf.seek(0)

    files = {"bundle_file": ("corrupt_json.zip", buf.getvalue(), "application/zip")}
    res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=admin_auth)
    assert res.status_code == 400
    assert "invalid or malformed json" in res.json()["detail"].lower()


def test_valid_signed_bundle_import(admin_auth):
    """Verify that a validly signed intelligence bundle imports cleanly."""
    from server.app.models.models import VulnerabilityCatalog, ThreatReputation
    test_cve = "CVE-2024-99999"
    test_sha = "11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff"

    bundle_data = {
        "vulnerabilities": [
            {
                "cve_id": test_cve,
                "app_name": "Test Secure Suite",
                "affected_versions_expr": "< 2.0.0",
                "cvss_score": 7.5,
                "severity": "HIGH",
                "fixed_in_version": "2.0.0",
                "summary": "Air-gapped bundle import test vulnerability.",
            }
        ],
        "threats": [
            {
                "sha256": test_sha,
                "vt_status": "Malicious",
                "vt_score": 85.0,
                "positives_count": 55,
                "total_engines": 70,
            }
        ],
    }
    manifest_bytes = json.dumps(bundle_data).encode("utf-8")
    sig = sign_payload(manifest_bytes)

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr("manifest.json", manifest_bytes)
        zf.writestr("signature.sig", sig)
    buf.seek(0)

    try:
        files = {"bundle_file": ("valid_intel.zip", buf.getvalue(), "application/zip")}
        res = client.post("/api/v2/offline/import-intelligence-bundle", files=files, headers=admin_auth)
        assert res.status_code == 200
        data = res.json()
        assert data["imported_vulnerabilities"] >= 1
        assert data["imported_threat_records"] >= 1
    finally:
        db = SessionLocal()
        try:
            db.query(VulnerabilityCatalog).filter(VulnerabilityCatalog.cve_id == test_cve).delete()
            db.query(ThreatReputation).filter(ThreatReputation.sha256 == test_sha).delete()
            db.commit()
        finally:
            db.close()
