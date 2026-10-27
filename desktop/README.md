# System Revamp Desktop Application (v2.0)

An ultra-premium, enterprise-grade Windows desktop application built with **Electron 34**, **React 18**, **Vite**, and **Node.js**.

Combines an **enterprise client endpoint protection suite** with the complete **fleet administration operations console** in a single, high-performance binary.

---

## Dual-Mode Architecture

The custom TitleBar features an instant mode switch between two dedicated operational profiles:

### 1. Endpoint Protection Mode (Workstation Shield)
- **Holographic Protection Center (`ProtectionCenter.jsx`)**: Powered by a 3D cyber shield core with radial glow rings, real-time status badges, and 1-click Quick Scan / Full Scan.
- **Deep Scanner Engine (`ScanView.jsx`)**: Circular SVG progress gauge (0% &rarr; 100%) and a 4-stage pipeline audit (System baseline &rarr; CIM PnP devices &rarr; Registry & Winget &rarr; Authenticode).
- **Hardware Driver Diagnostics (`DriversView.jsx`)**: Real-time detection of Windows PnP error codes (Code 28 missing, Code 10 failed start, Code 22 disabled) and 1-click PowerShell device repair.
- **Software Vulnerabilities (`VulnerabilitiesView.jsx`)**: Registry inspection matched with winget repositories for 1-click upgrades.
- **Authenticode Binary Integrity (`ThreatsView.jsx`)**: Zero-upload SHA-256 calculation and digital certificate verification.
- **Rust Canary Guard Integration (`canary_guard`)**: IPC over Windows Named Pipe `\\.\pipe\SystemRevampCanary` receiving real-time breach notifications with process containment state controls.

### 2. Fleet Operations Mode (Enterprise Admin Console)
- **Fleet Command Overview (`OverviewView.jsx`)**: Cyber operations center dashboard, fleet health index, online/offline device counters, CVE risk breakdown, academic lab distribution, and live outbound telemetry feed.
- **Workstations & Lab Endpoints (`DevicesView.jsx`)**: Searchable list of all fleet machines with risk badges and deep inspection modals (`DeviceDetailModal.jsx`) showing hardware specs, PnP drivers, installed software, and remote telemetry triggers.
- **Fleet Software & CVEs (`FleetSoftwareView.jsx`)**: SemVer drift analysis evaluating installed packages against OSV.dev and NVD 2.0 databases.
- **5-Stage Staged Remediation (`RemediationView.jsx`)**: Candidate discovery &rarr; Non-mutating Dry-Run simulation &rarr; Pilot Rollout (20%) &rarr; Health Assessment &rarr; Fleet Rollout (80%) with HMAC-SHA256 authorization and live subprocess streaming.
- **Compliance Reports (`ReportsView.jsx`)**: 1-Click export of authoritative RFC-4180 CSV compliance audit datasets.
- **Agent Enrollment & Deployment (`EnrollmentView.jsx`)**: Scoped token generation with copyable Windows GPO/Intune PowerShell and Linux deployment one-liners.

---

## Intensive Error Handling & Fault-Tolerant Engineering

The desktop application incorporates enterprise-grade crash resilience and error recovery:

1. **Multi-Tier Error Boundaries (`ViewErrorBoundary.jsx` & `ErrorBoundary`)**:
   - Every individual viewport is wrapped in an isolated error boundary. If an unexpected rendering exception occurs in any single view, the rest of the application (TitleBar, navigation, background security scanning) remains 100% operational.
   - The view renders an in-panel diagnostics banner with the exception message, a "Retry View" action, and a "Return to Protection Center" safe fallback.
   - Error states auto-reset upon navigating between tabs.

2. **Defensive Array & Telemetry Memoization**:
   - All collection props (`drivers`, `software`, `devices`, `tokens`) utilize defensive array filtering (`Array.isArray(x) ? x.filter(Boolean) : []`). Unreachable backend or failed IPC calls return safe empty collections without triggering `TypeError: Cannot read property of undefined`.

3. **IPC Timeout & Subprocess Protection**:
   - Native Windows PowerShell and CIM queries are executed with strict execution timeouts (12-15s), UTF-8 console output encoding enforcement, Base64 parameter encoding (mitigating command injection), and error-suppressed non-blocking callbacks.

4. **Battery & CPU Throttling on Window Concealment**:
   - The application monitors Electron window visibility events (`minimize`, `hide`, `show`). When the window is hidden to the system tray, background telemetry polling is throttled automatically to preserve client workstation CPU and battery life.

5. **Session-Scoped Credential Isolation**:
   - Fleet administrator tokens are stored in `sessionStorage` rather than persistent storage. Closing or terminating the application window immediately purges the active admin session, enforcing strict zero-trust security.

---

## Design System & Theme

- **Obsidian & Cyber Glass Palette**: Deep obsidian backdrop (`#050811`), glowing neon cyan (`#06b6d4`), emerald green (`#10b981`), and amber accents.
- **Holographic Cyber Shield Core**: High-res 3D emblem with refractive glass lighting and hexagonal particle rings.
- **Configurable Auto-Refresh**: Instant live polling with configurable rates (`Off`, `3s`, `5s`, `10s`, `30s`).
- **Strict Compliance**: Zero fake mocks, zero emojis, zero hard edges (`border-radius > 0` everywhere).

---

## Running Locally

```powershell
# 1. Navigate to desktop directory
cd desktop

# 2. Build the production renderer bundle
npm run build:renderer

# 3. Launch the desktop client
npm start

# 4. Or launch with live-reloading dev mode
npm run dev
```
