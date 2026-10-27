# System Revamp v2.0 — Canary Guard & Crumble Wall Specification

<p align="center">
  <strong>High-Performance Native Deception Technology, Shannon Entropy Forensics & Active Process Containment</strong>
</p>

---

## 1. Executive Summary & Design Philosophy

**Canary Guard** is System Revamp's high-integrity, anti-tamper cyber deception engine written in **Rust**. It implements the **"Crumble Wall"** defensive pattern: a multi-tiered array of sensitive, alphabetically prioritized decoy files placed in sensitive user and system directories.

Unlike traditional signature-based antivirus solutions that rely on known malware signatures, Canary Guard detects **adversarial intent and unauthorized behavior**:
1. **Near-Zero False Positives**: Benign applications and users have no legitimate reason to read, modify, or encrypt hidden decoy files. Any unauthorized modification has near 100% confidence of malicious activity.
2. **Sub-Millisecond Ransomware Interception**: Ransomware traversing directories alphabetically hits early-alphabet decoy tripwires (`_00__*`) before touching user data.
3. **Shannon Entropy Spike Detection**: By calculating the Shannon entropy ($0.0 - 8.0$) of modified files, the engine mathematically detects mass-encryption in real-time.
4. **Active Process Auto-Containment**: Employs low-level Windows NT kernel APIs (`NtSuspendProcess` from `ntdll.dll`) to freeze rogue processes before they can encrypt remaining sectors.

---

## 2. System Architecture & Component Mapping

```mermaid
flowchart TD
    subgraph Monitored_Sectors ["Monitored Decoy Sectors"]
        Outer["Documents, Desktop, Pictures<br/>_00__finances_and_passwords.kdbx<br/>_00__confidential_payroll_2026.xlsx"]
        Vault["AppData\\Local\\SystemRevamp\\Decoys<br/>.env.production.secrets"]
        TempFallback["%TEMP%\\SystemRevampDecoys<br/>_00__emergency_vault.kdbx"]
    end

    subgraph Rust_Engine ["Rust Canary Guard Daemon (canary-guard.exe)"]
        Watcher["IOCP File Watcher<br/>ReadDirectoryChangesW (0% Idle CPU)"]
        Forensics["Forensic Analyzer<br/>Shannon Entropy H(X) & Culprit PID"]
        Containment["Containment Controller<br/>NtSuspendProcess / TerminateProcess"]
        IPC["Named Pipe Server<br/>\\\\.\\pipe\\SystemRevampCanary"]
        FallbackLog["Persistent Event Buffer<br/>%LOCALAPPDATA%\\SystemRevamp\\canary_events.jsonl"]
    end

    subgraph Clients ["System Revamp Clients"]
        Desktop["Desktop Client (Electron 34 + React)<br/>Live Perimeter Grid & Instant Notifications"]
        Agent["Fleet Agent (Python 3.10+)<br/>agent.collectors.canary audits"]
        Server["Central Fleet Server<br/>Incident Aggregation & Lateral Movement Tracking"]
    end

    Outer --> Watcher
    Vault --> Watcher
    TempFallback --> Watcher
    Watcher --> Forensics
    Forensics -->|Optional Auto-Contain| Containment
    Forensics --> IPC
    Forensics --> FallbackLog
    IPC --> Desktop
    IPC --> Agent
    FallbackLog -.->|Fallback Read| Desktop
    FallbackLog -.->|Fallback Read| Agent
    Agent --> Server
```

---

## 3. Decoy Placement Strategy (The "Crumble Wall")

The Crumble Wall deploys decoy tripwires across multiple distinct security tiers:

| Security Tier | Target Directories | Decoy Filename Strategy | Primary Detection Target |
| :--- | :--- | :--- | :--- |
| **Tier 1: Outer Ransomware Wall** | `%USERPROFILE%\Documents`<br/>`%USERPROFILE%\Desktop`<br/>`%USERPROFILE%\Pictures` | `_00__finances_and_passwords.kdbx`<br/>`_00__confidential_payroll_2026.xlsx` | Ransomware sweeps (alphabetical encryption attacks). |
| **Tier 2: Credential Vault** | `%LOCALAPPDATA%\SystemRevamp\Decoys\` | `.env.production.secrets` | Info-stealers, credential dumpers, reconnaissance scripts. |
| **Tier 3: Emergency Fallback** | `%TEMP%\SystemRevampDecoys\` | `_00__emergency_vault.kdbx` | Activated if primary sectors are read-only or restricted. |

Each deployed decoy file contains a cryptographic tracking token (`SYSRVMP-CANARY-TOKEN-v1-<UUID>`) and is cataloged in the local signed manifest (`%LOCALAPPDATA%\SystemRevamp\canary_manifest.json`) alongside its baseline SHA-256 hash.

---

## 4. Forensic Telemetry & Mathematical Entropy Model

### Shannon Entropy Calculation
When a modification event fires on a decoy file, Canary Guard reads the modified byte stream using shared non-exclusive handles (`FILE_SHARE_READ | FILE_SHARE_WRITE`) and computes the Shannon entropy $H(X)$:

$$H(X) = -\sum_{i=0}^{255} P(x_i) \log_2 P(x_i)$$

* **Plaintext / Documents**: Typically $3.2 - 5.5$
* **Compressed Archives / Benign Binaries**: Typically $6.0 - 7.1$
* **Encrypted Ransomware Payloads**: **$> 7.20$** (Flags an **Entropy Spike**)

### Forensic Incident Schema
```json
{
  "incident_id": "inc-b472e9a01f9c",
  "timestamp": "2026-10-28T01:45:00Z",
  "canary_id": "canary-62326233",
  "filename": "_00__finances_and_passwords.kdbx",
  "file_path": "C:\\Users\\User\\Documents\\_00__finances_and_passwords.kdbx",
  "tier": "OuterRansomware",
  "event_kind": "Encrypted (High Entropy)",
  "shannon_entropy": 7.96,
  "is_entropy_spike": true,
  "culprit_pid": 4812,
  "culprit_process_name": "malicious_ransom.exe",
  "culprit_executable_path": "C:\\Users\\User\\AppData\\Local\\Temp\\malicious_ransom.exe",
  "culprit_cmdline": "malicious_ransom.exe --all-drives",
  "containment_status": "Successfully Suspended Rogue Process (PID: 4812)"
}
```

---

## 5. Active Containment Engine & Guardrails

When Canary Guard is executed with `--auto-contain`, rogue processes are halted at the kernel level using `NtSuspendProcess` before they can proceed to user files:

### Defensive Guardrails:
1. **Self-PID Protection**: Guardrail blocks containment if `PID == std::process::id()`.
2. **Core System Process Immunity**: Guardrail automatically rejects containment for PID `0` (Idle) and PID `4` (System).
3. **System Whitelist Protection**: Never interferes with critical Windows infrastructure binaries (`csrss.exe`, `smss.exe`, `wininit.exe`, `services.exe`, `lsass.exe`, `winlogon.exe`, `explorer.exe`, `svchost.exe`).
4. **Error Resilience**: Gracefully maps Windows error codes (e.g. `ERROR_ACCESS_DENIED` (Code 5) when targeting protected processes requiring elevated administrative tokens).

---

## 6. Multi-Tier Fallback Mechanisms

Canary Guard is engineered to guarantee operational continuity under degraded environment conditions:

1. **Persistent Event Log Buffer (`canary_events.jsonl`)**:
   * If the Named Pipe is busy or the desktop UI is offline, all events are automatically appended to `%LOCALAPPDATA%\SystemRevamp\canary_events.jsonl`.
   * Features automatic 5MB log rotation (`.jsonl.old`) to eliminate disk exhaustion risks.
2. **Sector Fallback**:
   * If user directories are inaccessible due to group policies, decoys automatically deploy to `%TEMP%\SystemRevampDecoys\`.
3. **Collector Fallback Discovery**:
   * If `canary_manifest.json` is missing or corrupted, the Python agent automatically crawls known sectors to detect active decoys and audit their hashes.
4. **Daemon Detection Fallback**:
   * Dual-stage daemon detection: `psutil` process table inspection with automated fallback to `tasklist /FI "IMAGENAME eq canary-guard.exe"`.

---

## 7. Command Line Reference

The compiled binary [`canary-guard.exe`](file:///c:/Users/Daksh%20Gehlot/OneDrive/Desktop/System%20Revamp/canary_guard/bin/canary-guard.exe) supports the following runtime flags:

| Flag | Argument | Default | Description |
| :--- | :--- | :--- | :--- |
| `--auto-contain` | None | Disabled (Passive) | Enables automated suspension/termination of offending PIDs. |
| `--action` | `suspend` \| `terminate` | `suspend` | Containment action to execute via Windows NT API. |
| `--pipe` | `<named_pipe_path>` | `\\.\pipe\SystemRevampCanary` | Custom Windows Named Pipe endpoint for IPC communication. |
| `--install-only` | None | False | Deploys/validates decoy tripwires across sectors and exits immediately. |
| `--help`, `-h` | None | None | Displays the command-line help menu. |

---

## 8. Automated Testing & Verification

Canary Guard includes 100% automated test coverage across both native Rust and Python layers:

### Run Rust Native Test Suite:
```powershell
# In canary_guard/ directory:
cargo test
```
*Tests verified*: Shannon entropy validation (empty, uniform, simulated ransomware), SHA-256 calculation, containment guardrails, config serialization, fallback event logging, and mock trap deployment.

### Run Python Collector Test Suite:
```powershell
# In repository root:
pytest tests/test_canary_collector.py -v
```
*Tests verified*: Intact tripwire verification, modified file breach detection, deleted file breach detection, uninstalled state handling, corrupted manifest recovery, and recent event log extraction.
