# System Revamp Desktop Client (McAfee-Style Endpoint Security)

An enterprise-grade, client-facing Windows desktop application built with **Electron 34**, **React 18**, **Vite**, and **Node.js**.

---

## Capabilities & Architecture

1. **Frameless TitleBar (`TitleBar.jsx`)**:
   - Custom draggable obsidian titlebar with real-time `PROTECTED` status pill.
   - Smooth Windows controls: Minimize, Maximize/Restore, and Close-to-Tray.

2. **System Tray Integration (`electron/main.js`)**:
   - Native Windows taskbar tray icon with right-click context menu:
     - 🛡️ Open Dashboard
     - ⚡ Run Quick Scan
     - ⚙️ Hardware Diagnostics
     - 🔄 Winget Software Updates
     - 🟢 Real-Time Protection Toggle (ON/OFF)
     - ❌ Quit Application
   - Close-to-tray protection: Clicking `X` minimizes the application to the system tray so real-time driver diagnostics remain active in the background.

3. **Protection Center (`ProtectionCenter.jsx`)**:
   - Iconic central McAfee security shield with live pulse animations (Emerald Green = Secure, Amber = Attention Needed, Cyan = Scanning).
   - 4 Security Pillars:
     - **Hardware Drivers**: Audited via Windows CIM PnP Entity.
     - **Software Vulnerabilities**: Tracked and updated via winget.
     - **Authenticode Signatures**: Cryptographic SHA-256 and digital certificate verification.
     - **Real-Time Guard**: Kernel & driver telemetry actively monitored.

4. **Deep Scanner (`ScanView.jsx`)**:
   - Real-time circular progress gauge (0% -> 100%) and 4-stage pipeline audit (System baseline -> PnP devices -> Registry & Winget -> Authenticode).

5. **Hardware Diagnostics (`DriversView.jsx`)**:
   - Direct inspection of PnP hardware devices with detection of Windows error codes:
     - Code 28 (Driver missing)
     - Code 10 (Failed to start)
     - Code 22 (Disabled)
   - 1-Click "Fix Device" action button.

6. **Software Vulnerabilities (`VulnerabilitiesView.jsx`)**:
   - Registry inspection matched with winget repositories for 1-click package upgrades.

7. **Fleet Sync (`FleetConnectView.jsx`)**:
   - Enrollment and sync connector to the central FastAPI fleet server (`http://localhost:8000`).

---

## Quick Start Guide

### 1. Launch in Development Mode (with Live Reload)
```powershell
cd desktop
npm run dev
```

### 2. Launch Built Production Desktop App
```powershell
cd desktop
npm run build:renderer
npm start
```

### 3. Build Windows 1-Click Installer (`.exe` / NSIS)
```powershell
cd desktop
npm run build:app
```
Generates a standalone `System Revamp Setup.exe` inside `desktop/dist-electron/`.
