# System Revamp Desktop Application (v2.0)

An ultra-premium, enterprise-grade Windows desktop application built with **Electron 34**, **React 18**, **Vite**, and **Node.js**.

Combines an **enterprise client endpoint protection suite** with the complete **fleet administration operations console**.

---

## Dual-Mode Architecture

The top bar features an instant toggle between two dedicated operational modes:

### 1. 🛡️ Endpoint Protection Mode (Workstation Shield)
- **Holographic Protection Center (`ProtectionCenter.jsx`)**: Powered by an AI-generated 3D cyber shield core with pulsating radial glow rings, real-time status badges, and 1-click Quick Scan / Full Scan.
- **Deep Scanner Engine (`ScanView.jsx`)**: Circular SVG progress gauge (0% &rarr; 100%) and a 4-stage pipeline audit (System baseline &rarr; CIM PnP devices &rarr; Registry & Winget &rarr; Authenticode).
- **Hardware Driver Diagnostics (`DriversView.jsx`)**: Real-time detection of Windows PnP error codes (Code 28 missing, Code 10 failed start, Code 22 disabled) and 1-click PowerShell device repair.
- **Software Vulnerabilities (`VulnerabilitiesView.jsx`)**: Registry inspection matched with winget repositories for 1-click upgrades.
- **Authenticode Binary Integrity (`ThreatsView.jsx`)**: Zero-upload SHA-256 calculation and digital certificate verification.

### 2. 🌐 Fleet Operations Mode (Enterprise Admin Console)
- **Fleet Command Overview (`OverviewView.jsx`)**: Futuristic cyber operations center banner, fleet health index, online/offline device counters, CVE risk breakdown, academic lab distribution, and live outbound telemetry feed.
- **Workstations & Lab Endpoints (`DevicesView.jsx`)**: Searchable list of all fleet machines with risk badges and deep inspection modals (`DeviceDetailModal.jsx`) showing hardware specs, PnP drivers, installed software, and remote telemetry triggers.
- **Fleet Software & CVEs (`FleetSoftwareView.jsx`)**: SemVer drift analysis evaluating installed packages against OSV.dev and NVD 2.0 databases.
- **5-Stage Staged Remediation (`RemediationView.jsx`)**: Candidate discovery &rarr; Non-mutating Dry-Run simulation &rarr; Pilot Rollout (20%) &rarr; Health Assessment &rarr; Fleet Rollout (80%) with HMAC-SHA256 authorization and live subprocess streaming.
- **Compliance Reports (`ReportsView.jsx`)**: 1-Click export of authoritative RFC-4180 CSV compliance audit datasets.
- **Agent Enrollment & Deployment (`EnrollmentView.jsx`)**: Scoped token generation with copyable Windows GPO/Intune PowerShell and Linux deployment one-liners.

---

## Design System & AI Art

- **Obsidian & Cyber Glass Palette**: Deep obsidian backdrop (`#050811`), glowing neon cyan (`#06b6d4`), emerald green (`#10b981`), and amber accents.
- **Holographic Cyber Shield Core**: High-res 3D emblem with refractive glass lighting and hexagonal particle rings.
- **Cyber Fleet Operations Banner**: Wide cinematic operations center visual for fleet overviews.
- **Configurable Auto-Refresh**: Instant live polling with configurable rates (`Off`, `3s`, `5s`, `10s`, `30s`).
- **Strict Compliance**: Zero fake mocks, zero emojis, zero hard edges (`border-radius > 0` everywhere).

---

## Running Locally

```powershell
# 1. Navigate to desktop directory
cd desktop

# 2. Launch production desktop client
npm run build:renderer
npm start

# 3. Or launch with live-reloading dev mode
npm run dev
```
