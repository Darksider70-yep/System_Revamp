import pytest
from fastapi.testclient import TestClient
from server.main import app

client = TestClient(app)


def test_defense_in_depth_security_headers():
    """Verify that all enterprise HTTP security headers are stamped on API responses."""
    res = client.get("/")
    assert res.status_code == 200
    headers = res.headers

    # 1. MIME-type sniffing protection
    assert headers.get("X-Content-Type-Options") == "nosniff"

    # 2. Clickjacking protection
    assert headers.get("X-Frame-Options") == "DENY"

    # 3. Modern XSS protection setting
    assert headers.get("X-XSS-Protection") == "0"

    # 4. Strict Transport Security (HSTS)
    assert "Strict-Transport-Security" in headers
    assert "max-age=" in headers["Strict-Transport-Security"]
    assert "includeSubDomains" in headers["Strict-Transport-Security"]

    # 5. Referrer Policy
    assert headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"

    # 6. Content Security Policy (CSP)
    assert "Content-Security-Policy" in headers
    csp = headers["Content-Security-Policy"]
    assert "default-src 'self'" in csp
    assert "frame-ancestors 'none'" in csp
    assert "object-src 'none'" in csp

    # 7. Permissions Policy
    assert "Permissions-Policy" in headers
    assert "camera=()" in headers["Permissions-Policy"]
    assert "microphone=()" in headers["Permissions-Policy"]
    assert "geolocation=()" in headers["Permissions-Policy"]

    # 8. Server Software Masking
    assert headers.get("Server") == "SystemRevamp-SecurityShield/2.0"


def test_security_headers_present_on_error_responses():
    """Verify security headers are preserved even on 404 and 401 error responses."""
    res_404 = client.get("/api/v2/non-existent-endpoint")
    assert res_404.status_code == 404
    assert res_404.headers.get("X-Content-Type-Options") == "nosniff"
    assert res_404.headers.get("X-Frame-Options") == "DENY"
    assert "Content-Security-Policy" in res_404.headers
    assert res_404.headers.get("Server") == "SystemRevamp-SecurityShield/2.0"
