# System Revamp v2.0 — Migration Guide

This document outlines the architectural evolution and migration from legacy System Revamp v1.0 to the v2.0 Fleet Platform.

For the comprehensive enterprise migration manual (including coexistence and cutover playbooks for **Symantec Altiris**, **Microsoft Intune / SCCM**, and **JumpCloud**), see [`docs/LEGACY_MIGRATION_GUIDE.md`](docs/LEGACY_MIGRATION_GUIDE.md).

---

## 1. Summary of Major Changes

| Category | Legacy Architecture (v1.0) | Fleet Architecture (v2.0) | Reason for Change |
|---|---|---|---|
| **Target Scope** | Single standalone workstation | Multi-tenant computer labs & enterprise fleet (1 to 10,000+ machines) | Enterprise readiness for computer labs & bulk hardware purchases. |
| **Service Model** | 4 separate FastAPI microservices on ports 8000, 8001, 8002, 8003 | Consolidated into 1 **Central Fleet Server** (:8000) + 1 **Endpoint Agent Daemon** + **Web Console** (:3000) & **Desktop App** | Simplifies deployment, removes port conflicts, and eliminates inbound network exposure on endpoints. |
| **Containerization** | Docker Compose (Linux-only) | Scrapped. Native Windows Service / Linux systemd server & agent installation | Docker cannot access native host Windows Registry, CIM PnP hardware, or Authenticode signatures. |
| **Authentication** | Shared static `X-Internal-Key` with optional bypass | Mandatory Argon2id password hashing, JWT sessions, scoped Enrollment Tokens, and HMAC device tokens | Eliminates static shared secrets; enforces multi-tenant isolation. |
| **Risk Scoring** | Discrepancies between docs & code (Node 20 vs 22) | Authoritative deterministic rule table: Major jump $\ge 2$ or CVSS $\ge 7.0$ = Critical, 1 major = High, minor = Medium, patch/current = Low | Ensures reproducible, verified compliance auditing across fleet. |
| **Driver Diagnostics** | INF-catalog heuristics & deprecated `wmic` | Native `Get-CimInstance Win32_PnPEntity` where `ConfigManagerErrorCode != 0` | Accurate detection of missing, corrupted, or disabled hardware drivers (Code 28, Code 10, Code 22). |
| **Exposure Assessment** | Simulated placeholder CVEs | **Real Exposure Assessment** matched against OSV.dev and NVD 2.0 databases via streaming SSE | Delivers authentic vulnerability telemetry and fixed-in version guidance. |
| **Threat Protection** | Local VirusTotal API key per machine | Centralized server-side VT queue (4 req/min rate limit) & fleet-wide SHA-256 cache with Authenticode verification | Single API key serves entire fleet; zero-upload digital certificate checks protect user privacy. |
| **Remediation** | Hardcoded 8-entry Winget dictionary | Data-driven database table with 5-stage staged rollouts (Dry-Run &rarr; Approval &rarr; Pilot 20% &rarr; Fleet 80%) | Enterprise staged rollouts, error prevention, and live subprocess logging. |

---

## 2. Directory Structure Evolution

```
Legacy v1.0 Structure             v2.0 Fleet Structure
├── backend/                      ├── agent/             # Outbound background daemon
│   ├── scanner_service/   --->   │   ├── collectors/    # System, Software, Drivers, Hashes
│   ├── version_service/   --->   │   ├── commands/      # Allowlisted executor & handlers
│   ├── protection_service/--->   │   └── main.py        # CLI & daemon runner
│   └── drivers_api.py     --->   ├── server/            # Central FastAPI Fleet Server (:8000)
├── frontend/              --->   │   ├── app/           # Models, Auth, APIs, Services
├── docker-compose.yml (DELETED)  ├── frontend/          # React 18 Web Admin Console (:3000)
                                  ├── desktop/           # Electron 34 Desktop Application (Vite)
                                  ├── installer/         # Windows (GPO/SCCM) & Linux (systemd)
                                  ├── docs/              # 25 authoritative enterprise manuals
                                  ├── scripts/           # Client SDK, backup, secret rotation & CI guards
                                  └── tests/             # Unit & integration test suites
```

---

## 3. Quick Migration Checklist for Administrators

1. **Stop Legacy Services**: Terminate any running v1.0 Python microservices or Docker Compose stacks.
2. **Launch Central Server**:
   ```powershell
   pip install -r requirements.txt
   python -m server.main
   ```
   *Note: An initial SuperAdmin account is automatically seeded on first launch: `admin@systemrevamp.local` / `Admin@123456`.*
3. **Launch Admin Web Console or Desktop Client**:
   - Web Console: `cd frontend && npm start` (runs on `http://localhost:3000`)
   - Desktop Client: `cd desktop && npm start` (launches Electron 34 application)
4. **Generate Enrollment Token**: From the Admin Console or Desktop App, navigate to *Enrollment Tokens* $\rightarrow$ *Create Enrollment Token*.
5. **Deploy v2.0 Agent Daemons**:
   ```powershell
   powershell -ExecutionPolicy Bypass -File install-agent.ps1 -ServerUrl http://<SERVER_IP>:8000 -EnrollToken <TOKEN>
   ```
6. **Monitor Fleet**: Workstations immediately report baseline telemetry and appear in the Admin Dashboard.
