import json
from unittest.mock import patch

import pyotp
from fastapi.testclient import TestClient

from server.app.auth.device_auth import derive_device_signing_key, sign_command
from server.app.auth.password import verify_password
from server.app.core.config import settings
from server.app.core.database import SessionLocal
from server.app.core.rate_limiter import login_account_limiter, login_ip_limiter
from server.app.models.models import AdminUser, Organization, Site, Lab, Command
from server.app.api.logs_api import _csv_safe
from server.main import app

client = TestClient(app)


def _login(email: str = "admin@systemrevamp.local", password: str = "Admin@123456"):
    login_ip_limiter.clear()
    login_account_limiter.clear()
    resp = client.post("/api/v2/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    data = resp.json()
    return {"Authorization": f"Bearer {data['access_token']}"}, data["user"]


def test_sso_rejects_unverified_state_even_with_mock_claims():
    resp = client.post(
        "/api/v2/auth/sso/callback",
        json={
            "code": "fake_code",
            "state": "forged_state_not_issued",
            "claims": {
                "sub": "attacker",
                "email": "attacker@evil.example",
                "groups": ["secops-admins"],
            },
        },
    )
    assert resp.status_code == 400
    assert "Anti-CSRF" in resp.json()["detail"]


def test_sso_rejects_mock_claims_in_production():
    auth_resp = client.get("/api/v2/auth/sso/authorize")
    state = auth_resp.json()["state"]
    old_env = settings.ENV
    try:
        settings.ENV = "production"
        resp = client.post(
            "/api/v2/auth/sso/callback",
            json={
                "code": "fake_code",
                "state": state,
                "claims": {
                    "sub": "attacker",
                    "email": "attacker@evil.example",
                    "groups": ["secops-admins"],
                },
            },
        )
        assert resp.status_code == 400
        assert "forbidden in production" in resp.json()["detail"]
    finally:
        settings.ENV = old_env


def test_per_device_signing_key_is_isolated_from_master_and_other_devices():
    k1 = derive_device_signing_key("device-aaa")
    k2 = derive_device_signing_key("device-bbb")
    assert k1 != settings.DEVICE_SIGNING_KEY
    assert k2 != settings.DEVICE_SIGNING_KEY
    assert k1 != k2
    assert settings.BUNDLE_SIGNING_KEY != settings.DEVICE_SIGNING_KEY

    s1 = sign_command("cmd-1", "rescan", "{}", device_id="device-aaa")
    s2 = sign_command("cmd-1", "rescan", "{}", device_id="device-bbb")
    assert s1 != s2


def test_fleet_command_restricted_to_superadmin_and_cross_org_approval_blocked():
    db = SessionLocal()
    try:
        other_org = Organization(name="Other Audit Org")
        db.add(other_org)
        db.flush()
        other_site = Site(org_id=other_org.id, name="Other Site")
        db.add(other_site)
        db.flush()
        other_lab = Lab(site_id=other_site.id, name="Other Lab")
        db.add(other_lab)
        db.flush()

        from server.app.auth.password import hash_password
        other_admin = AdminUser(
            org_id=other_org.id,
            email="orgadmin.other@audit.local",
            name="Other OrgAdmin",
            password_hash=hash_password("StrongPass@2026"),
            role="OrgAdmin",
            is_active=True,
        )
        db.add(other_admin)
        db.flush()

        # Create a pending command in the primary org
        primary_org = db.query(Organization).filter(Organization.name != "Other Audit Org").first()
        primary_cmd = Command(
            org_id=primary_org.id,
            target_type="fleet",
            target_id="all",
            command_type="rescan",
            params_json="{}",
            status="pending",
            created_by="superadmin",
        )
        db.add(primary_cmd)
        db.commit()
        cmd_id = primary_cmd.id
    finally:
        db.close()

    other_headers, _ = _login("orgadmin.other@audit.local", "StrongPass@2026")

    # OrgAdmin cannot dispatch fleet-wide command
    fleet_resp = client.post(
        "/api/v2/commands/queue",
        headers=other_headers,
        json={"target_type": "fleet", "target_id": "all", "command_type": "rescan"},
    )
    assert fleet_resp.status_code == 403

    # OrgAdmin cannot approve another org's command
    approve_resp = client.post(
        "/api/v2/commands/approve",
        headers=other_headers,
        json={"command_id": cmd_id, "approved": True},
    )
    assert approve_resp.status_code == 403


def test_webhook_ssrf_blocks_metadata_and_private_ips():
    admin_headers, _ = _login()
    resp = client.post(
        "/api/v2/siem/webhooks",
        headers=admin_headers,
        json={
            "name": "SSRF Test",
            "target_url": "http://169.254.169.254/latest/meta-data/",
            "events": ["*"],
        },
    )
    assert resp.status_code == 400
    assert "restricted internal address" in resp.json()["detail"]


def test_command_sanitizer_blocks_powershell_metacharacters():
    admin_headers, _ = _login()
    resp = client.post(
        "/api/v2/commands/queue",
        headers=admin_headers,
        json={
            "target_type": "fleet",
            "target_id": "all",
            "command_type": "enable-device",
            "params": {"device_id": "USB\\VID_1(Get-Process)"},
        },
    )
    assert resp.status_code == 400
    assert "illegal shell metacharacters" in resp.json()["detail"]


def test_totp_failed_attempts_trigger_rate_limit():
    db = SessionLocal()
    try:
        from server.app.auth.password import hash_password
        org = db.query(Organization).first()
        user = db.query(AdminUser).filter(AdminUser.email == "totp.user@audit.local").first()
        if not user:
            user = AdminUser(
                org_id=org.id,
                email="totp.user@audit.local",
                name="TOTP User",
                password_hash=hash_password("StrongPass@2026"),
                role="LabAdmin",
                totp_enabled=True,
                totp_secret=pyotp.random_base32(),
                is_active=True,
            )
            db.add(user)
            db.commit()
    finally:
        db.close()

    login_ip_limiter.clear()
    login_account_limiter.clear()

    statuses = []
    for _ in range(6):
        r = client.post(
            "/api/v2/auth/login",
            json={"email": "totp.user@audit.local", "password": "StrongPass@2026", "totp_code": "000000"},
        )
        statuses.append(r.status_code)

    assert 429 in statuses


def test_csv_formula_injection_neutralized():
    assert _csv_safe("=cmd|' /C calc'!A0").startswith("'")
    assert _csv_safe("+1+1").startswith("'")
    assert _csv_safe("@SUM(A1)").startswith("'")
    assert _csv_safe("normal log message") == "normal log message"


def test_password_verify_rejects_non_hex_fallback():
    assert verify_password("anything", "not-a-valid-argon2-or-sha256-hash") is False


def test_sso_live_oidc_exchange_fails_closed_when_disabled():
    auth_resp = client.get("/api/v2/auth/sso/authorize")
    state = auth_resp.json()["state"]
    old_enabled = settings.SSO_ENABLED
    try:
        settings.SSO_ENABLED = False
        resp = client.post(
            "/api/v2/auth/sso/callback",
            json={"code": "real_auth_code", "state": state},
        )
        assert resp.status_code == 400
        assert "SSO is not enabled" in resp.json()["detail"]
    finally:
        settings.SSO_ENABLED = old_enabled


def test_sso_live_oidc_exchange_uses_discovery_and_userinfo():
    auth_resp = client.get("/api/v2/auth/sso/authorize")
    state = auth_resp.json()["state"]

    class _FakeResp:
        def __init__(self, status_code, payload):
            self.status_code = status_code
            self._payload = payload
        def raise_for_status(self):
            if self.status_code >= 400:
                raise RuntimeError("http error")
        def json(self):
            return self._payload

    def _fake_get(url, **kwargs):
        if "openid-configuration" in url:
            return _FakeResp(200, {
                "token_endpoint": "https://idp.example/token",
                "userinfo_endpoint": "https://idp.example/userinfo",
            })
        return _FakeResp(200, {
            "sub": "oidc_live_user_42",
            "email": "live.sso@example.org",
            "name": "Live SSO User",
            "groups": ["lab-supervisors"],
        })

    def _fake_post(url, **kwargs):
        return _FakeResp(200, {"access_token": "idp_tok_xyz"})

    old_enabled, old_id, old_secret = settings.SSO_ENABLED, settings.SSO_CLIENT_ID, settings.SSO_CLIENT_SECRET
    try:
        settings.SSO_ENABLED = True
        settings.SSO_CLIENT_ID = "client-123"
        settings.SSO_CLIENT_SECRET = "secret-456"
        with patch("server.app.auth.sso.requests.get", side_effect=_fake_get), \
             patch("server.app.auth.sso.requests.post", side_effect=_fake_post):
            resp = client.post(
                "/api/v2/auth/sso/callback",
                json={"code": "real_code_abc", "state": state},
            )
        assert resp.status_code == 200
        assert resp.json()["user"]["email"] == "live.sso@example.org"
        assert resp.json()["user"]["role"] == "LabAdmin"
    finally:
        settings.SSO_ENABLED = old_enabled
        settings.SSO_CLIENT_ID = old_id
        settings.SSO_CLIENT_SECRET = old_secret
