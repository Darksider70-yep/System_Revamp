# System Revamp v2.0

<p align="center">
  <strong>Enterprise Fleet Endpoint Intelligence, PnP Driver Diagnostics, Binary Integrity & Remediation Platform</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Version-2.0.0-1e3a8a.svg?style=for-the-badge" alt="Version 2.0.0" />
  <img src="https://img.shields.io/badge/Architecture-Fleet%20Agent%20%2B%20Central%20Server-0284c7.svg?style=for-the-badge" alt="Fleet Architecture" />
  <img src="https://img.shields.io/badge/Desktop-Electron%2034%20%7C%20React%2018%20%7C%20Vite-6366f1.svg?style=for-the-badge&logo=electron&logoColor=white" alt="Desktop Client" />
  <img src="https://img.shields.io/badge/Web%20Console-React%2019%20%7C%20Design%20Tokens-059669.svg?style=for-the-badge&logo=react&logoColor=white" alt="Web Console" />
  <img src="https://img.shields.io/badge/Backend-FastAPI%20%7C%20SQLite%20%7C%20Keyless%20Connectors-0284c7.svg?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Security-Argon2id%20%2B%20HMAC--SHA256-1e293b.svg?style=for-the-badge" alt="Security" />
  <img src="https://img.shields.io/badge/Deception_Tech-Rust_Canary_Tripwires-e11d48.svg?style=for-the-badge&logo=rust&logoColor=white" alt="Rust Canary Guard" />
  <img src="https://img.shields.io/badge/Data%20Integrity-100%25%20Real%20Telemetry-10b981.svg?style=for-the-badge" alt="Data Integrity" />
</p>

---

## Overview

**System Revamp v2.0** is an enterprise-grade endpoint intelligence, hardware driver diagnostics, and automated software vulnerability platform designed for university computer labs, academic workstations, and large enterprise workstation fleets.

### Core Principles:
1. **Zero Fake or Hardcoded Data**: Every metric, row, status, version, CVE, driver, and hash on screen originates from live agent telemetry, the database, or real upstream connectors (OSV.dev, NVD 2.0, endoflife.date, PyPI, native `winget`). Honest empty states are presented whenever telemetry has not yet been collected.
2. **Soft, Fluid Human-Centric UI**: Built on an authoritative CSS token system (`tokens.css`) with zero hard edges (`border-radius > 0` on every element), a unified Navy / Slate / Cyan / Emerald palette, diffuse shadows, configurable auto-refresh rates (Off, 3s, 5s, 10s, 30s), and Lucide React icons (zero emojis).
3. **Outbound-Only Endpoint Design**: Managed workstations never expose listening network ports. Telemetry and heartbeat reports are transmitted outbound over TLS, with local SQLite buffering during network outages.

### Architecture Components:
- **Rust Canary Guard (`canary_guard/`)**: High-performance cyber deception and anti-ransomware daemon compiled to native Windows binary (`canary-guard.exe`, 735 KB). Plants multi-tier decoy tripwires (outer ransomware bait files and credential vault traps), monitors filesystem changes via Windows I/O Completion Ports (`ReadDirectoryChangesW`) with 0% idle CPU overhead, computes Shannon entropy spikes ($H(X) > 7.2$) to detect ransomware mass-encryption in real time, and executes sub-millisecond process auto-containment (`NtSuspendProcess`). Streams alerts over Named Pipe `\\.\pipe\SystemRevampCanary` with fallback JSONL disk buffering.
- **Endpoint Agent (`agent/`)**: Lightweight background Windows Service (`SystemRevampAgent` paired with `SystemRevampCanary`). Uses outbound-only communication (no open listening network ports). Hardened with strict NTFS Discretionary Access Control Lists (DACLs) granting write access exclusively to `NT AUTHORITY\SYSTEM` and `BUILTIN\Administrators`. Performs native registry inspection, Windows Package Manager (`winget`) upgrade audits, CIM PnP hardware diagnostics, and binary Authenticode signature verification. Buffers reports in local SQLite queue during network partitions. Packaged into a zero-dependency WiX Toolset v3.14 MSI installer (`SystemRevampAgent.wxs`) with automated Active Directory GPO deployment script (`install-agent.ps1`).
- **Central Fleet Server (`server/`)**: High-throughput FastAPI platform backed by PostgreSQL 16 connection pooling with read replicas, Redis/RAM sub-millisecond PresenceCache, async streaming telemetry bus, RFC 7644 SCIM 2.0 user lifecycle, OIDC Enterprise SSO (Okta, Azure AD, Ping Identity), and hardware TPM 2.0 device attestation.
- **SOC, SIEM & Threat Sharing Ecosystem (`server/app/api/siem_api.py`)**: Real-time telemetry export pipeline supporting ArcSight Common Event Format (CEF:0), RFC-5424 Structured Syslog, Splunk HTTP Event Collector (HEC), OASIS STIX 2.1 Threat Intelligence Bundles (for MISP / OpenCTI / CISA), and HMAC-SHA256 signed SecOps webhooks with replay attack protection.
- **Desktop Application (`desktop/`)**: Enterprise Windows desktop application (Electron 34 + React 18 + Vite) engineered for mission-critical reliability with multi-tier error boundaries (`ViewErrorBoundary`), instant disk hydration, safe array memoization, session-scoped credential isolation, and battery-friendly window visibility throttling. Operates with an instant toggle between two dedicated operational modes:
  1. *Endpoint Protection Mode (Workstation Shield)*: Holographic cyber shield core, circular progress gauge, 4-stage pipeline audit (System baseline, CIM PnP devices, Registry & Winget, Authenticode), hardware driver diagnostics (Code 28, Code 10, Code 22), software vulnerabilities, and digital certificate verification.
  2. *Fleet Operations Mode (Enterprise Admin)*: Futuristic cyber operations center overview, fleet health index, CVE risk breakdown, lab distribution, deep workstation inspection modals, staged rollouts, CSV export, and scoped enrollment token generation.
- **Web Admin Console (`frontend/`)**: React administrative console featuring responsive fleet overviews, single-machine deep inspections, 5-stage staged remediation pipelines (Pilot 20% / Fleet 80%), configurable real-time auto-refresh, and RFC-4180 CSV compliance reporting.
- **Product Showcase Website (`website/`)**: High-performance marketing and product landing page featuring interactive live simulators (PnP driver diagnostics, SemVer risk calculator, 5-stage remediation stepper), dual-mode architecture deep dives, and deployment center.

---

## 4-Phase Enterprise Transformation

| Phase | Milestone | Git Commit | Key Architectural Deliverables |
|---|---|---|---|
| **Phase 1** | Endpoint Hardening & Windows System Integration | [`0a63110`](file:///c:/Users/Daksh%20Gehlot/OneDrive/Desktop/System%20Revamp/installer/windows/SystemRevampAgent.wxs) | Dual Windows Services (`SystemRevampCanary` in Rust + `SystemRevampAgent` in Python), NTFS ACL security locks restricting write access to SYSTEM/Administrators, WiX Toolset MSI packaging (`SystemRevampAgent.wxs`), and silent GPO PowerShell installer (`install-agent.ps1`). |
| **Phase 2** | Enterprise Identity & Zero-Trust Access | [`93266f1`](file:///c:/Users/Daksh%20Gehlot/OneDrive/Desktop/System%20Revamp/server/app/auth/sso.py) | RFC 7644 SCIM 2.0 user lifecycle provisioning (`/scim/v2/*`), OIDC Enterprise SSO integration (Okta, Azure AD, Ping), and TPM 2.0 hardware public-key attestation binding cryptographic identity to physical endpoints. |
| **Phase 3** | High-Throughput Distributed Telemetry & HA | [`33a81c7`](file:///c:/Users/Daksh%20Gehlot/OneDrive/Desktop/System%20Revamp/server/app/services/presence_cache.py) | PostgreSQL 16 HA connection pooling with read replicas, sub-millisecond RAM/Redis PresenceCache, async streaming telemetry bus, and production multi-node Docker HA compose stack (`docker-compose.ha.yml`). |
| **Phase 4** | SOC, SIEM & Security Ecosystem Integration | [`8474f95`](file:///c:/Users/Daksh%20Gehlot/OneDrive/Desktop/System%20Revamp/server/app/api/siem_api.py) | ArcSight CEF:0 forwarder, RFC-5424 structured syslog stream, Splunk HEC batching, OASIS STIX 2.1 Threat Intelligence sharing bundles, and real-time HMAC-SHA256 signed SecOps webhooks (`X-Revamp-Signature`). |

---

## Key Capabilities

| Capability | Description | Upstream / Collector Source |
|---|---|---|
| **Fleet Software Discovery** | Native registry traversal (`HKLM`/`HKCU`, `WOW6432Node`) on Windows and native `winget upgrade` inspection to identify actionable upgrade candidates. | `agent.collectors.software` |
| **Deterministic Risk Engine** | SemVer drift analysis: Major drift $\ge 2$ or CVSS $\ge 7.0$ = Critical, 1 major = High, minor = Medium, current = Low. Integrates upstream version caches and native `winget` sources. | `server.services.risk_engine` |
| **Canary Guard & Crumble Wall** | Multi-tier decoy tripwires, zero-overhead IOCP filesystem watcher, Shannon entropy calculation ($H(X) > 7.2$), culprit PID identification, and kernel-level `NtSuspendProcess` process auto-containment. | `canary_guard` (Rust) & `agent.collectors.canary` |
| **Zero-Upload Threat Protection** | Local SHA-256 calculation and Windows Authenticode digital signature validation. Optional VirusTotal API integration. | `agent.collectors.software` |
| **PnP Hardware Diagnostics** | Windows CIM engine (`Win32_PnPEntity`) filtering for hardware error codes (Code 28 missing, Code 10 failed start, Code 22 disabled). Remote hardware re-enablement via signed commands. | `agent.collectors.drivers` |
| **Dual-Mode Desktop Client** | Electron 34 desktop client toggling between holographic endpoint defense and central fleet administration with multi-tier `ViewErrorBoundary` error resilience and IPC hardware integration. | `desktop/src/App.jsx` |
| **Enterprise Identity & SCIM** | Automated RFC 7644 SCIM 2.0 provisioning and OIDC enterprise single sign-on with Azure AD, Okta, and Ping. | `server.app.api.scim_api` |
| **SIEM & SOC Forwarders** | Standardized streaming telemetry in ArcSight CEF:0, RFC-5424 Syslog, Splunk HEC, and OASIS STIX 2.1 threat sharing. | `server.app.services.siem_exporter` |
| **HMAC SecOps Webhooks** | Real-time cryptographically signed notifications (`t=<timestamp>,v1=<hmac>`) dispatched to SOAR automation playbooks (Cortex XSOAR, Tines, Torq, Slack). | `server.app.services.webhook_dispatcher` |
| **5-Stage Staged Remediation** | Staged rollouts with candidate filtering (`risk_filter=outdated`), non-mutating dry-run previews, HMAC-signed authorization, phased execution (Pilot 20% &rarr; Fleet 80%), and live subprocess log reporting. | `agent.commands.executor` |
| **Real-Time Auto-Refresh & Observability** | Configurable polling (3s, 5s, 10s, 30s) providing instant reflection of driver state changes, heartbeat updates, and command execution progress. | `frontend/src/components/layout/TopBar.jsx` |
| **Air-Gapped Sync & Installer Cache** | Cryptographically signed offline intelligence bundles with SHA-256 integrity validation and central LAN installer storage. | `server.api.offline_api` |
| **Real Exposure Assessment** | Real-time SSE streaming evaluating installed software against OSV.dev and NVD 2.0 databases with single-use ticket tokens. | `server.services.cve_connectors` |

---

## Quick Start Guide

### 1. Prerequisites
- Python 3.10+
- Node.js 18+ and npm

### 2. Central Fleet Server Setup
```powershell
# 1. Install backend dependencies
pip install -r requirements.txt

# 2. Launch Central Server (Port 8000)
python -m server.main
```
*Note: An initial SuperAdmin account is automatically seeded on first launch: `admin@systemrevamp.local` / `Admin@123456`.*

---

### 3. Desktop Application Setup (Recommended)
```powershell
# 1. Navigate to desktop directory
cd desktop

# 2. Install dependencies & build renderer
npm install
npm run build:renderer

# 3. Launch the desktop client
npm start

# Or launch with live-reloading dev mode:
npm run dev
```

---

### 4. Web Admin Console Setup
```powershell
# 1. Navigate to frontend directory
cd frontend

# 2. Install dependencies & launch dev server (Port 3000)
npm install
npm start
```
*The Web Admin Console opens at `http://localhost:3000` and proxies API requests to `http://localhost:8000`.*

---

### 5. Product Showcase Website
```powershell
# Launch the static product showcase website (Port 4173)
python -m http.server 4173 --directory website
```
*Visit `http://localhost:4173` to explore the interactive simulators, dual-mode showcase, and enterprise specifications.*

---

### 6. Agent Enrollment & Deployment (Windows Endpoint)
```powershell
# 1. Generate an enrollment token via Desktop App or Web Console -> Enrollment Tokens.

# 2. On the target managed endpoint, enroll with the central server:
python -m agent.main enroll --server "http://<SERVER_IP>:8000" --token "<ENROLLMENT_TOKEN>"

# 3. Run immediate baseline scan (captures system specs, software, drivers, and winget upgrades):
python -m agent.main scan

# 4. Start daemon background service:
# Standard User (Telemetry, driver reporting, and non-elevated tasks):
python -m agent.main run-daemon

# Elevated PowerShell (Recommended for system-wide software remediation & winget upgrades):
Start-Process powershell -Verb RunAs -ArgumentList "python -m agent.main run-daemon"
```

---

### 7. Rust Canary Guard & Crumble Wall Setup (Deception Daemon)
```powershell
# 1. Run the Canary Guard background daemon with active auto-containment enabled:
.\canary_guard\bin\canary-guard.exe --auto-contain --action suspend

# 2. Or deploy/verify decoy tripwires across monitored sectors:
.\canary_guard\bin\canary-guard.exe --install-only

# 3. Audit canary status via Python agent collector:
python -c "from agent.collectors.canary import collect_canary_status; import json; print(json.dumps(collect_canary_status(), indent=2))"

# 4. Run automated Rust integration & entropy test suite:
cd canary_guard
cargo test
```

---

## Verification & CI Guard

System Revamp includes a strict CI guard script ensuring zero mock data, zero hard edges, and zero emojis leak into production code:

```powershell
# 1. Run the automated mock and UI integrity scanner:
python scripts/verify_no_mocks.py

# 2. Run the complete automated test suite:
pytest tests/ -p no:cacheprovider

# 3. Build the Desktop application renderer:
cd desktop
npm run build:renderer

# 4. Build the Web Admin Console production bundle:
cd ../frontend
npm run build
```

---

## Authoritative Documentation Suite

The complete technical and architectural documentation library is organized under [`docs/`](docs/README.md):

| Document | Description |
|---|---|
| [**Documentation Portal & Sitemap**](docs/README.md) | Complete documentation index, visual sitemap, and topic overview. |
| [**Architecture Blueprint**](docs/architecture.md) | Enterprise topology, agent queue state machine, database ER diagram, and sizing metrics. |
| [**Architecture Decision Records**](docs/ADR.md) | Formal ADRs (001–005) covering outbound-only, dual database, HMAC signing, and keyless connectors. |
| [**API Reference Manual**](docs/api_reference.md) | Authoritative REST & streaming SSE API documentation with sequence diagrams and OpenAPI schemas. |
| [**Production Setup & Installation**](docs/setup_and_installation.md) | Production server deployment (systemd / Nginx / TLS), database setup, and agent guides. |
| [**Enterprise Bulk Deployment**](docs/ENTERPRISE_DEPLOYMENT_GPO.md) | Active Directory GPO startup scripts, Microsoft Intune Win32 apps, SCCM, and Ansible. |
| [**High Availability & Failover**](docs/HIGH_AVAILABILITY.md) | Tier 4 scaling (>10k hosts), PostgreSQL Patroni replication, RTO < 30s failover, and jitter backoff. |
| [**Monitoring & Observability**](docs/MONITORING_AND_OBSERVABILITY.md) | Prometheus metrics, Alertmanager rules, Grafana dashboard blueprints, SLOs, and log aggregation. |
| [**Operations & Maintenance Runbook**](docs/OPERATIONS_AND_RUNBOOK.md) | Daily health checks, hot SQLite backups (`VACUUM INTO`), log rotation, and incident playbooks. |
| [**Incident Response & War Games**](docs/INCIDENT_RESPONSE_PLAYBOOK.md) | P1-P4 severity escalation matrix, fleet-wide malware playbooks, post-mortem templates, and drills. |
| [**Production Deployment Checklist**](docs/DEPLOYMENT_CHECKLIST.md) | Security pre-flight validation (T-48h), capacity planning worksheet, and executive sign-off gates. |
| [**Versioning & Upgrades**](docs/VERSIONING_AND_UPGRADES.md) | SemVer 2.0 semantics, client-server compatibility matrix, canary rollouts, and blue-green upgrades. |
| [**Python SDK & Automation**](docs/PYTHON_SDK_EXAMPLES.md) | Production Python SDK client wrapper, automated offline fleet checking, and SSE consumers. |
| [**Driver & Protection Engine**](docs/driver_and_protection_engine.md) | Windows CIM diagnostics, Microsoft Setup Class GUIDs, problem error codes, and Authenticode. |
| [**Canary Guard & Crumble Wall**](docs/canary_guard_and_crumble_wall.md) | Native Rust deception engine (`canary-guard.exe`), multi-tier decoys, Shannon entropy analysis ($H(X) > 7.2$), `NtSuspendProcess` rogue process auto-containment, and Named Pipe IPC. |
| [**Air-Gapped Sync & Staged Remediation**](docs/offline_and_remediation.md) | Signed intelligence bundles, LAN installer cache, dry-run previews, and HMAC signing. |
| [**Legacy Migration & Cutover**](docs/LEGACY_MIGRATION_GUIDE.md) | Strategic replacement playbooks for Symantec Altiris, Microsoft Intune/SCCM, JumpCloud, and v1.0. |
| [**Cryptographic Key Management**](docs/KEY_MANAGEMENT.md) | Key hierarchy, 256-bit CSPRNG storage, HSM integration, Shamir secret sharing, and rotation. |
| [**Encryption & Data Protection**](docs/ENCRYPTION_AND_DATA_PROTECTION.md) | SQLCipher, PostgreSQL TDE, 7-year FERPA retention schedule, student data minimization, and GDPR. |
| [**STRIDE Threat Model & Security**](docs/THREAT_MODEL.md) | STRIDE analysis, adversary personas, cryptographic key hierarchy, and mitigations. |
| [**Compliance & Standards Mapping**](docs/COMPLIANCE_AND_AUDITING.md) | Mapping crosswalk to NIST SP 800-53 Rev. 5, CIS Controls v8, ISO/IEC 27001, and CSV auditing. |
| [**Enterprise Standards & SLA**](docs/ENTERPRISE_STANDARDS.md) | SOC 2 Type II alignment, NIST CSF 2.0 mapping, SLA contracts, customer onboarding, and licensing. |
| [**Testing Strategy & Validation**](docs/TESTING_AND_VALIDATION.md) | Testing pyramid, unit test matrix, chaos engineering scenarios, and security regression suites. |
| [**Data Lineage & Provenance Specification**](docs/DATA_LINEAGE.md) | Field-by-field lineage mapping from agent collectors through DB tables to Admin Console widgets. |
| [**Design System Specification**](docs/DESIGN.md) | Authoritative CSS token hierarchy (`tokens.css`), color palette, zero-hard-edge rules, and typography. |
| [**Hardcoded Audit & Remediation Log**](docs/HARDCODED_AUDIT.md) | Comprehensive itemized log of all purged placeholder data and mock keywords. |
| [**v1.0 $\rightarrow$ v2.0 Migration Guide**](MIGRATION.md) | Architectural evolution from legacy multi-service model to consolidated fleet platform. |

---

## Document Dependencies & Operational Cross-References

- **Deploying to air-gapped labs?**
  $\rightarrow$ See: [`offline_and_remediation.md`](docs/offline_and_remediation.md) + [`KEY_MANAGEMENT.md`](docs/KEY_MANAGEMENT.md) + [`ENCRYPTION_AND_DATA_PROTECTION.md`](docs/ENCRYPTION_AND_DATA_PROTECTION.md)

- **Setting up monitoring & alerting?**
  $\rightarrow$ See: [`MONITORING_AND_OBSERVABILITY.md`](docs/MONITORING_AND_OBSERVABILITY.md) + [`OPERATIONS_AND_RUNBOOK.md`](docs/OPERATIONS_AND_RUNBOOK.md)

- **Planning for 10,000+ endpoints?**
  $\rightarrow$ See: [`architecture.md`](docs/architecture.md) (Tier 4 sizing) + [`HIGH_AVAILABILITY.md`](docs/HIGH_AVAILABILITY.md) + [`MONITORING_AND_OBSERVABILITY.md`](docs/MONITORING_AND_OBSERVABILITY.md)

- **Detecting ransomware or break-ins with deception tripwires?**
  $\rightarrow$ See: [`canary_guard_and_crumble_wall.md`](docs/canary_guard_and_crumble_wall.md) + [`driver_and_protection_engine.md`](docs/driver_and_protection_engine.md) + [`THREAT_MODEL.md`](docs/THREAT_MODEL.md)

- **Handling a security incident or malware detection?**
  $\rightarrow$ See: [`INCIDENT_RESPONSE_PLAYBOOK.md`](docs/INCIDENT_RESPONSE_PLAYBOOK.md) + [`KEY_MANAGEMENT.md`](docs/KEY_MANAGEMENT.md) + [`THREAT_MODEL.md`](docs/THREAT_MODEL.md)

- **Replacing legacy tools (Altiris, Intune, JumpCloud)?**
  $\rightarrow$ See: [`LEGACY_MIGRATION_GUIDE.md`](docs/LEGACY_MIGRATION_GUIDE.md) + [`ENTERPRISE_DEPLOYMENT_GPO.md`](docs/ENTERPRISE_DEPLOYMENT_GPO.md)

- **Automating fleet operations via Python?**
  $\rightarrow$ See: [`PYTHON_SDK_EXAMPLES.md`](docs/PYTHON_SDK_EXAMPLES.md) + [`api_reference.md`](docs/api_reference.md)

- **Conducting a pre-launch or compliance audit (SOC 2, FERPA, HIPAA)?**
  $\rightarrow$ See: [`DEPLOYMENT_CHECKLIST.md`](docs/DEPLOYMENT_CHECKLIST.md) + [`ENTERPRISE_STANDARDS.md`](docs/ENTERPRISE_STANDARDS.md) + [`ENCRYPTION_AND_DATA_PROTECTION.md`](docs/ENCRYPTION_AND_DATA_PROTECTION.md)

---

## Platform Glossary & Domain Terms

| Term | Definition in System Revamp Platform |
|---|---|
| **Authenticode** | Microsoft digital signature standard verifying binary publisher identity and tamper-free integrity. |
| **CIM (Common Information Model)** | Modern DMTF object-oriented management interface in Windows (`Get-CimInstance`), superseding legacy WMI. |
| **PnP Error Code** | Hardware problem status reported by CIM (e.g. Code 28: Missing Driver, Code 10: Failed to Start, Code 22: Disabled). |
| **Outbound-Only** | Architecture where endpoints never open listening network sockets; all sessions originate outbound over TLS to the server. |
| **WAL Mode** | SQLite Write-Ahead Logging concurrency mode supporting concurrent readers and writers without lock contention. |
| **Air-Gap Bundle** | Cryptographically signed zip bundle carrying threat definitions and installer cache for offline network sync. |
| **HMAC Command Signing** | Server-side cryptographic signature validating remote remediation commands before endpoint execution. |
| **Ephemeral Ticket** | Single-use 30-second token generated for browser SSE streams and burned immediately upon connection. |

---

## License
Proprietary & Commercial Software License &copy; 2026 Daksh Gehlot / System Revamp. All rights reserved.

This software is commercial and proprietary intellectual property for startup enterprise operations. Unauthorized copying, reverse engineering, redistribution, or modification is strictly prohibited. See [LICENSE](LICENSE) for complete commercial terms, evaluation licensing, and proprietary rights restrictions.

