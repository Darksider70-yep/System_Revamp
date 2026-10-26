import io
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from server.main import app
from server.app.core.config import settings
from server.app.core.database import SessionLocal
from server.app.models.models import AdminUser, InstallerCache
from server.app.auth.jwt_handler import create_access_token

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


def test_disallowed_file_extension_rejected(admin_auth):
    """Verify that uploading executable scripts like .bat, .ps1, .sh, .php is strictly blocked."""
    dangerous_extensions = [
        "exploit.bat",
        "backdoor.ps1",
        "malware.sh",
        "webshell.php",
        "script.vbs",
    ]

    for filename in dangerous_extensions:
        files = {"installer_file": (filename, b"echo exploit", "application/octet-stream")}
        data = {"app_name": "Test App", "version": "1.0.0"}
        res = client.post("/api/v2/offline/installers/upload", data=data, files=files, headers=admin_auth)
        assert res.status_code == 400
        assert "disallowed installer file format" in res.json()["detail"].lower()


def test_path_traversal_filename_sanitized(admin_auth):
    """Verify that path traversal in filenames is sanitized into safe basename inside INSTALLER_DIR."""
    traversal_filename = "../../windows/system32/malicious.msi"
    dummy_payload = b"FAKE_MSI_BINARY_DATA"

    files = {"installer_file": (traversal_filename, dummy_payload, "application/octet-stream")}
    data = {"app_name": "Sanitization Test", "version": "2.0.0"}

    res = client.post("/api/v2/offline/installers/upload", data=data, files=files, headers=admin_auth)
    assert res.status_code == 200
    res_data = res.json()

    # Verify returned filename does NOT contain directory traversal
    saved_filename = res_data["filename"]
    assert ".." not in saved_filename
    assert "/" not in saved_filename
    assert "\\" not in saved_filename

    # Clean up generated file and DB entry
    db = SessionLocal()
    try:
        entry = db.query(InstallerCache).filter(InstallerCache.sha256 == res_data["sha256"]).first()
        if entry:
            file_on_disk = Path(entry.storage_path)
            if file_on_disk.exists():
                file_on_disk.unlink()
            db.delete(entry)
            db.commit()
    finally:
        db.close()
