"""
System Revamp v2.0 - Production Deployment Pre-Flight Check
Validates runtime prerequisites, secrets, writable paths, DB/Redis connectivity,
and deployment artifacts before launching in production.
"""

import importlib
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

REQUIRED_MODULES = [
    "fastapi",
    "uvicorn",
    "sqlalchemy",
    "pydantic",
    "requests",
    "packaging",
]

REQUIRED_DEPLOY_FILES = [
    "Dockerfile",
    "docker-compose.ha.yml",
    "nginx.ha.conf",
    "requirements.txt",
    ".env.example",
    "installer/windows/install-agent.ps1",
    "installer/linux/install-agent.sh",
]


def run_preflight() -> int:
    failures = 0
    warnings = 0

    print("=" * 64)
    print("  System Revamp v2.0 - Deployment Pre-Flight Check")
    print("=" * 64)

    # 1. Python version
    py_ok = sys.version_info >= (3, 10)
    print(f"[{'OK' if py_ok else 'FAIL'}] Python version: {sys.version.split()[0]} (min 3.10)")
    if not py_ok:
        failures += 1

    # 2. Required Python packages
    for mod in REQUIRED_MODULES:
        try:
            importlib.import_module(mod)
            print(f"[OK] Module available: {mod}")
        except ImportError:
            print(f"[FAIL] Missing required module: {mod}")
            failures += 1

    # 3. Deployment artifacts
    for rel in REQUIRED_DEPLOY_FILES:
        path = ROOT / rel
        if path.exists():
            print(f"[OK] Deployment asset present: {rel}")
        else:
            print(f"[FAIL] Missing deployment asset: {rel}")
            failures += 1

    # 4. Writable server_data & log directory
    data_dir = ROOT / "server_data" / "logs"
    try:
        data_dir.mkdir(parents=True, exist_ok=True)
        probe = data_dir / ".preflight_write_test"
        probe.write_text("ok", encoding="utf-8")
        probe.unlink()
        print(f"[OK] Writable data/log dir: {data_dir}")
    except OSError as exc:
        print(f"[FAIL] Data/log dir not writable ({data_dir}): {exc}")
        failures += 1

    # 5. Secrets hygiene
    env_mode = os.getenv("APP_ENV", "development").lower()
    for var in ("SECRET_KEY", "DEVICE_SIGNING_KEY"):
        val = os.getenv(var, "")
        if not val:
            if env_mode == "production":
                print(f"[WARN] {var} not set in env (will fall back to server_data persistent secret file)")
                warnings += 1
            else:
                print(f"[OK] {var} managed via server_data persistent file (dev mode)")
        elif len(val) < 32:
            print(f"[WARN] {var} length {len(val)} < 32 chars; generate 256-bit hex secret.")
            warnings += 1
        else:
            print(f"[OK] {var} configured ({len(val)} chars)")

    # 6. Database connectivity
    try:
        from sqlalchemy import text
        from server.app.core.database import engine
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        print("[OK] Database connectivity verified (SELECT 1)")
    except Exception as exc:
        print(f"[FAIL] Database connectivity failed: {exc}")
        failures += 1

    # 7. Optional Redis connectivity
    redis_url = os.getenv("REDIS_URL", "")
    if redis_url:
        try:
            import redis
            client = redis.Redis.from_url(redis_url, socket_connect_timeout=3)
            client.ping()
            print("[OK] Redis connectivity verified")
        except Exception as exc:
            print(f"[WARN] Redis unreachable ({exc}); server will fall back to in-memory mode")
            warnings += 1
    else:
        print("[INFO] REDIS_URL not configured (single-node in-memory mode)")

    print("-" * 64)
    print(f"Summary: {failures} failure(s), {warnings} warning(s)")
    print("=" * 64)
    return 1 if failures > 0 else 0


if __name__ == "__main__":
    sys.exit(run_preflight())
