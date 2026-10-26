import pytest
from fastapi.testclient import TestClient

from server.main import app
from server.app.core.database import SessionLocal
from server.app.models.models import AuditLog
from server.app.core.rate_limiter import SlidingWindowRateLimiter, login_account_limiter, login_ip_limiter
from server.app.auth.password import validate_password_complexity

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_rate_limiters():
    login_account_limiter.clear()
    login_ip_limiter.clear()
    yield
    login_account_limiter.clear()
    login_ip_limiter.clear()


def test_sliding_window_rate_limiter_unit():
    """Verify rate limiter sliding window and lockout logic."""
    limiter = SlidingWindowRateLimiter(max_requests=3, window_seconds=60, lockout_seconds=120)

    # 1st, 2nd, 3rd attempts recorded
    for _ in range(3):
        assert limiter.is_rate_limited("client-1")[0] is False
        limiter.record_attempt("client-1")

    # 4th attempt triggers rate limit lockout
    is_limited, retry_after = limiter.is_rate_limited("client-1")
    assert is_limited is True
    assert retry_after > 0

    # Reset clears lockout
    limiter.reset("client-1")
    assert limiter.is_rate_limited("client-1")[0] is False


def test_login_brute_force_lockout_and_audit():
    """Verify that multiple failed logins trigger 429 and create AuditLog entries."""
    target_email = "admin@systemrevamp.local"

    # Execute 5 failed logins to exceed account threshold
    for i in range(5):
        res = client.post(
            "/api/v2/auth/login",
            json={"email": target_email, "password": f"WrongPass_{i}!"},
        )
        assert res.status_code == 401

    # 6th attempt should be blocked with 429 Too Many Requests
    blocked_res = client.post(
        "/api/v2/auth/login",
        json={"email": target_email, "password": "AnyPassword!"},
    )
    assert blocked_res.status_code == 429
    body = blocked_res.json()
    assert "temporarily locked" in body["detail"].lower()
    assert "Retry-After" in blocked_res.headers

    # Verify audit log recorded the failed login attempts
    db = SessionLocal()
    try:
        logs = db.query(AuditLog).filter(AuditLog.action == "admin_login_failed").all()
        assert len(logs) >= 5
        assert any(target_email in l.details_json for l in logs)
    finally:
        db.close()


def test_password_complexity_validator():
    """Verify that weak or trivial passwords are strictly rejected."""
    # Too short
    valid, msg = validate_password_complexity("Short1!")
    assert valid is False
    assert "8 characters" in msg

    # Missing uppercase
    valid, msg = validate_password_complexity("nouppercase123!")
    assert valid is False
    assert "uppercase" in msg

    # Missing lowercase
    valid, msg = validate_password_complexity("NOLOWERCASE123!")
    assert valid is False
    assert "lowercase" in msg

    # Missing special/digit
    valid, msg = validate_password_complexity("NoDigitsOrSpecial")
    assert valid is False
    assert "digit or special" in msg

    # Trivial common passwords
    for common in ["password", "12345678", "admin123", "systemrevamp"]:
        valid, msg = validate_password_complexity(common)
        assert valid is False

    # Strong compliant passwords
    valid, _ = validate_password_complexity("Admin@123456")
    assert valid is True

    valid, _ = validate_password_complexity("Enterprise#Secure!2026")
    assert valid is True
