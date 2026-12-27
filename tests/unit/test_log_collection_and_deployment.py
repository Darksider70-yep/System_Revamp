import json
import time
import uuid
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from agent.collectors import logs as agent_logs
from agent.commands import executor
from server.main import app

client = TestClient(app)


def _login_and_enroll():
    login = client.post(
        "/api/v2/auth/login",
        json={"email": "admin@systemrevamp.local", "password": "Admin@123456"},
    )
    assert login.status_code == 200
    login_data = login.json()
    admin_headers = {"Authorization": f"Bearer {login_data['access_token']}"}
    org_id = login_data["user"]["org_id"]

    tok = client.post(
        "/api/v2/admin/enrollment-tokens",
        json={"org_id": org_id, "name": "Log Test Token", "max_uses": 5, "expires_days": 1},
        headers=admin_headers,
    )
    assert tok.status_code == 200
    raw_token = tok.json()["token"]

    enroll = client.post(
        "/api/v2/agent/enroll",
        json={
            "enrollment_token": raw_token,
            "hostname": "LOG-TEST-HOST-01",
            "os_name": "Windows",
            "os_version": "11",
            "ip_address": "127.0.0.1",
            "agent_version": "2.0.0",
        },
    )
    assert enroll.status_code == 200
    data = enroll.json()
    return admin_headers, data["device_id"], {"X-Device-Token": data["device_token"]}


def test_secret_redaction_strips_tokens_and_keys():
    raw = 'Connecting with Bearer eyJhbGciOiJIUzI1NiJ9.abc and device_token="supersecret123" password=MyPass! X-Device-Token: tok_999'
    cleaned = agent_logs.redact_secrets(raw)
    assert "eyJhbGciOiJIUzI1NiJ9" not in cleaned
    assert "supersecret123" not in cleaned
    assert "MyPass!" not in cleaned
    assert "tok_999" not in cleaned
    assert "[REDACTED]" in cleaned


def test_incremental_log_tailing_and_rotation(tmp_path: Path):
    log_file = tmp_path / "agent.log"
    log_file.write_text("2026-12-27 [INFO] first line\n2026-12-27 [ERROR] second error\n", encoding="utf-8")
    cursors = {}

    first = agent_logs._tail_file_incremental(log_file, "agent", cursors, max_entries=50)
    assert len(first) == 2
    assert first[1]["level"] == "ERROR"

    # Second read with no new lines returns empty
    second = agent_logs._tail_file_incremental(log_file, "agent", cursors, max_entries=50)
    assert second == []

    # Simulate rotation (file truncated to smaller size)
    log_file.write_text("2026-12-27 [WARNING] rotated line\n", encoding="utf-8")
    third = agent_logs._tail_file_incremental(log_file, "agent", cursors, max_entries=50)
    assert len(third) == 1
    assert third[0]["level"] == "WARNING"


def test_support_bundle_excludes_secrets():
    with patch.object(agent_logs, "collect_os_event_logs", return_value=[]):
        bundle = agent_logs.build_support_bundle()
    serialized = json.dumps(bundle)
    assert "device_token" not in serialized
    assert "command_signing_key" not in serialized
    assert "agent" in bundle and "queue" in bundle and "logs" in bundle


def test_collect_logs_command_dry_run():
    ok, data, log = executor.dispatch_command(
        "collect-logs",
        {"nonce": f"collect_logs_{uuid.uuid4().hex[:12]}", "expires_at": time.time() + 120},
        dry_run=True,
    )
    assert ok is True
    assert data["action"] == "collect-logs"
    assert "Dry run" in log


def test_healthz_readyz_and_metrics_endpoints():
    h = client.get("/healthz")
    assert h.status_code == 200
    assert h.json()["status"] == "ok"

    r = client.get("/readyz")
    assert r.status_code == 200
    assert r.json()["status"] == "ready"
    assert r.json()["checks"]["database"] == "ok"

    m = client.get("/api/v2/metrics")
    assert m.status_code == 200
    assert "systemrevamp_device_logs_total" in m.text
    assert "systemrevamp_security_incidents_total" in m.text
    assert 'systemrevamp_command_dispatched_total{status="failed"}' in m.text


def test_end_to_end_log_ingestion_query_export_and_purge():
    admin_headers, device_id, agent_headers = _login_and_enroll()

    # Ingest batch
    resp = client.post(
        "/api/v2/agent/logs",
        headers=agent_headers,
        json={
            "device_id": device_id,
            "entries": [
                {"source": "agent", "level": "INFO", "message": "Agent daemon started cleanly"},
                {"source": "canary_guard", "level": "CRITICAL", "message": "Canary decoy modified test event"},
                {"source": "windows_event_system", "level": "ERROR", "message": "Driver error code 10 reported"},
            ],
        },
    )
    assert resp.status_code == 200
    assert resp.json()["ingested_count"] == 3

    # Query filtered logs
    q = client.get(f"/api/v2/admin/logs?device_id={device_id}&level=CRITICAL", headers=admin_headers)
    assert q.status_code == 200
    items = q.json()["items"]
    assert len(items) >= 1
    assert items[0]["source"] == "canary_guard"

    # Summary endpoint
    summary = client.get("/api/v2/admin/logs/summary?since_hours=24", headers=admin_headers)
    assert summary.status_code == 200
    assert summary.json()["total_logs"] >= 3
    assert "by_level" in summary.json() and "by_source" in summary.json()

    # Export JSONL and CSV
    exp_jsonl = client.get(f"/api/v2/admin/logs/export?format=jsonl&device_id={device_id}", headers=admin_headers)
    assert exp_jsonl.status_code == 200
    assert "Canary decoy modified test event" in exp_jsonl.text

    exp_csv = client.get(f"/api/v2/admin/logs/export?format=csv&device_id={device_id}", headers=admin_headers)
    assert exp_csv.status_code == 200
    assert "log_timestamp,device_id,source,level,message" in exp_csv.text

    # Purge endpoint (retention 3650 keeps fresh logs, succeeds cleanly)
    purge = client.delete("/api/v2/admin/logs/purge?retention_days=3650", headers=admin_headers)
    assert purge.status_code == 200
    assert "deleted_count" in purge.json()
