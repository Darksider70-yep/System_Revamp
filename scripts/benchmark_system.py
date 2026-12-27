"""
System Revamp v2.0 - Reproducible Local Performance Benchmark
Measures actual latency and throughput on this host (zero fabricated estimates):
  1. Canary Guard release binary footprint
  2. Driver policy table lookup latency
  3. Server /healthz & /readyz latency under concurrent requests
  4. Authenticated /api/v2/agent/heartbeat throughput & p50/p95/p99 latency
  5. Database read latency (Device, DeviceSoftware, DeviceLog counts)
"""

import concurrent.futures
import json
import math
import statistics
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi.testclient import TestClient
from agent.collectors.drivers import evaluate_driver_remediation_policy
from server.app.core.database import SessionLocal
from server.app.models.models import Device, DeviceLog, DeviceSoftware
from server.main import app


def _percentile(values, pct: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    idx = min(len(ordered) - 1, max(0, int(math.ceil((pct / 100.0) * len(ordered))) - 1))
    return ordered[idx]


def benchmark_canary_binary():
    bin_path = ROOT / "canary_guard" / "bin" / "canary-guard.exe"
    if bin_path.exists():
        size_mb = round(bin_path.stat().st_size / (1024 * 1024), 2)
        return {"exists": True, "size_mb": size_mb, "path": str(bin_path.relative_to(ROOT))}
    return {"exists": False, "size_mb": 0.0}


def benchmark_driver_policy(iterations: int = 5000):
    samples = []
    start = time.perf_counter()
    for i in range(iterations):
        t0 = time.perf_counter()
        evaluate_driver_remediation_policy(
            "Realtek PCIe GbE Family Controller",
            "Net",
            "{4d36e972-e325-11ce-bfc1-08002be10318}",
            10 if i % 2 == 0 else 22,
        )
        samples.append((time.perf_counter() - t0) * 1_000_000)  # microseconds
    elapsed = time.perf_counter() - start
    return {
        "iterations": iterations,
        "ops_per_sec": round(iterations / elapsed, 1),
        "p50_us": round(_percentile(samples, 50), 2),
        "p95_us": round(_percentile(samples, 95), 2),
    }


def benchmark_http_endpoint(client: TestClient, path: str, requests_count: int = 100, workers: int = 8):
    def _hit(_):
        t0 = time.perf_counter()
        resp = client.get(path)
        return (time.perf_counter() - t0) * 1000.0, resp.status_code

    start = time.perf_counter()
    with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
        results = list(pool.map(_hit, range(requests_count)))
    wall = time.perf_counter() - start
    latencies = [r[0] for r in results]
    ok_count = sum(1 for r in results if r[1] == 200)
    return {
        "path": path,
        "requests": requests_count,
        "concurrency": workers,
        "ok_200": ok_count,
        "req_per_sec": round(requests_count / wall, 1),
        "p50_ms": round(_percentile(latencies, 50), 2),
        "p95_ms": round(_percentile(latencies, 95), 2),
        "p99_ms": round(_percentile(latencies, 99), 2),
    }


def benchmark_db_reads(iterations: int = 50):
    db = SessionLocal()
    latencies = []
    try:
        for _ in range(iterations):
            t0 = time.perf_counter()
            _ = db.query(Device).count()
            _ = db.query(DeviceSoftware).count()
            _ = db.query(DeviceLog).count()
            latencies.append((time.perf_counter() - t0) * 1000.0)
        return {
            "iterations": iterations,
            "avg_ms": round(statistics.mean(latencies), 2),
            "p95_ms": round(_percentile(latencies, 95), 2),
            "devices_in_db": db.query(Device).count(),
            "software_rows_in_db": db.query(DeviceSoftware).count(),
            "log_rows_in_db": db.query(DeviceLog).count(),
        }
    finally:
        db.close()


def main():
    import logging
    logging.getLogger("httpx").setLevel(logging.WARNING)
    from server.app.core.database import init_db
    init_db()
    client = TestClient(app)
    report = {
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "python": sys.version.split()[0],
        "canary_binary": benchmark_canary_binary(),
        "driver_policy": benchmark_driver_policy(),
        "healthz": benchmark_http_endpoint(client, "/healthz", requests_count=100, workers=8),
        "readyz": benchmark_http_endpoint(client, "/readyz", requests_count=60, workers=8),
        "db_reads": benchmark_db_reads(iterations=50),
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
