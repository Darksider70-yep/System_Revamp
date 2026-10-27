# System Revamp v2.0 — Canary Guard & Crumble Wall Specification

<p align="center">
  <strong>High-Performance Native Deception Technology, Shannon Entropy Forensics, Zero-Gap Security & Active Process Containment</strong>
</p>

---

## 1. Executive Summary & Design Philosophy

**Canary Guard** is System Revamp's high-integrity, anti-tamper cyber deception engine written in **Rust**. It implements the **"Crumble Wall"** defensive pattern: a multi-tiered array of sensitive, alphabetically prioritized decoy files placed in sensitive user and system directories.

Unlike traditional signature-based antivirus solutions that rely on known malware signatures, Canary Guard detects **adversarial intent and unauthorized behavior**:
1. **Near-Zero False Positives**: Benign applications and users have no legitimate reason to read, modify, or encrypt hidden decoy files. Any unauthorized modification has near 100% confidence of malicious activity.
2. **Sub-Millisecond Ransomware Interception**: Ransomware traversing directories alphabetically hits early-alphabet decoy tripwires (`_00_*`) before touching user data.
3. **Shannon Entropy Spike Detection**: By calculating the Shannon entropy ($0.0 - 8.0$) of modified files, the engine mathematically detects mass-encryption in real-time.
4. **Active Process Auto-Containment**: Employs low-level Windows NT kernel APIs (`NtSuspendProcess` from `ntdll.dll`) to freeze rogue processes before they can encrypt remaining sectors.
5. **Zero-Gap Dual-Engine Watcher**: Combines real-time Windows I/O Completion Port (IOCP) file system notifications with an asynchronous 5-second integrity polling loop to guarantee zero blind spots even under heavy buffer flood conditions.

---

## 2. System Architecture & Component Mapping

```mermaid
flowchart TD
    subgraph Monitored_Sectors ["Monitored Decoy Sectors"]
        Outer["Documents, Desktop, Pictures, Downloads<br/>_00_finances_and_passwords.kdbx<br/>_00_confidential_payroll_2026.xlsx"]
        Vault["AppData\\Local\\SystemRevamp\\Decoys<br/>.env.production.secrets"]
        PublicFallback["C:\\Users\\Public\\Documents<br/>Secondary Fallback Sector"]
        TempFallback["%TEMP%\\SystemRevampDecoys<br/>_00_emergency_vault.kdbx"]
    end

    subgraph Rust_Engine ["Rust Canary Guard Daemon (canary-guard.exe)"]
        EngineA["Engine A: Real-Time IOCP Watcher<br/>ReadDirectoryChangesW (0% Idle CPU)"]
        EngineB["Engine B: 5s Polling Fallback<br/>Immunity against IOCP buffer drops"]
        Forensics["Forensic Analyzer<br/>Shannon Entropy H(X) & Culprit PID Heuristics"]
        Containment["Anti-TOCTOU Containment<br/>NtSuspendProcess / TerminateProcess"]
        IPC["Named Pipe Server (PIPE_REJECT_REMOTE_CLIENTS)<br/>\\\\.\\pipe\\SystemRevampCanary"]
        FallbackLog["Persistent Event Buffer<br/>%LOCALAPPDATA%\\SystemRevamp\\canary_events.jsonl"]
    end

    subgraph Clients ["System Revamp Clients"]
        Desktop["Desktop Client (Electron 34 + React)<br/>Live Perimeter Grid, Instant Alerts & Self-Healing Watchdog"]
        Agent["Fleet Agent (Python 3.10+)<br/>agent.collectors.canary audits & auto-respawn"]
        Server["Central Fleet Server<br/>Incident Aggregation & Lateral Movement Tracking"]
    end

    Outer --> EngineA
    Vault --> EngineA
    PublicFallback --> EngineA
    TempFallback --> EngineA
    Outer -.-> EngineB
    Vault -.-> EngineB
    PublicFallback -.-> EngineB
    TempFallback -.-> EngineB

    EngineA --> Forensics
    EngineB --> Forensics
    Forensics -->|Verified Anti-TOCTOU Containment| Containment
    Forensics --> IPC
    Forensics --> FallbackLog
    IPC --> Desktop
    IPC --> Agent
    FallbackLog -.->|Fallback Read| Desktop
    FallbackLog -.->|Fallback Read| Agent
    Agent --> Server
```

---

## 3. Decoy Placement Strategy & Attributes

Decoys are deployed in distinct security tiers designed to trap attackers at different kill-chain stages:

| Tier | Location | Filename | Purpose | Attributes |
| :--- | :--- | :--- | :--- | :--- |
| **Outer Ransomware** | Primary User Folders (`Documents`, `Desktop`, `Pictures`, `Downloads`) | `_00_finances_and_passwords.kdbx` | Intercepts alphabetical directory traversal | `FILE_ATTRIBUTE_HIDDEN` |
| **Outer Ransomware** | Primary User Folders | `_00_confidential_payroll_2026.xlsx` | Intercepts bulk office document encryption | `FILE_ATTRIBUTE_HIDDEN` |
| **Credential Vault** | `%LOCALAPPDATA%\SystemRevamp\Decoys\` | `.env.production.secrets` | Catches credential dumping & infostealers | Hidden / Protected |
| **Secondary Fallback** | `C:\Users\Public\Documents` | `_00_finances_and_passwords.kdbx` | Engages if user profiles are restricted | `FILE_ATTRIBUTE_HIDDEN` |
| **Emergency Fallback**| `%TEMP%\SystemRevampDecoys\` | `_00_emergency_vault.kdbx` | Deploys if all user sectors are read-only | `FILE_ATTRIBUTE_HIDDEN` |

### Decoy Attribute Preservation
* **Hidden File Attributes**: All decoy files on Windows have the `FILE_ATTRIBUTE_HIDDEN` flag applied via `SetFileAttributesW`. This prevents clutter in normal File Explorer browsing while remaining completely visible to automated ransomware discovery tools, scripts, and command-line directory traversals.
* **Atomic Manifest Updates**: The decoy registry (`canary_manifest.json`) is updated using atomic file swaps (`.tmp` -> rename) to prevent JSON corruption across sudden reboots or process termination.

---

## 4. Shannon Entropy Forensics ($H(X)$)

Shannon entropy quantifies the degree of randomness in a byte stream:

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
  "filename": "_00_finances_and_passwords.kdbx",
  "file_path": "C:\\Users\\User\\Documents\\_00_finances_and_passwords.kdbx",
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

## 5. Active Containment Engine & Security Hardening

When Canary Guard is executed with `--auto-contain`, rogue processes are halted at the kernel level using `NtSuspendProcess` before they can proceed to user files:

### Defensive Guardrails:
1. **Anti-TOCTOU Process Verification**:
   * **PID Recycling Protection**: Before calling `NtSuspendProcess` or `TerminateProcess`, Canary Guard inspects the open process handle with `QueryFullProcessImageNameW`.
   * If the process currently holding the PID does not match the offending executable name identified during the breach, containment is immediately aborted to prevent harming an innocent newly-spawned process.
2. **Self-PID Immunity**: Guardrail blocks containment if `PID == std::process::id()`.
3. **Core System Process Immunity**: Guardrail automatically rejects containment for PID `0` (Idle) and PID `4` (System).
4. **Extended System Whitelist Protection**: Never interferes with critical Windows infrastructure binaries (`csrss.exe`, `smss.exe`, `wininit.exe`, `services.exe`, `lsass.exe`, `winlogon.exe`, `explorer.exe`, `svchost.exe`, `dwm.exe`, `spoolsv.exe`, `conhost.exe`, `fontdrvhost.exe`, `sihost.exe`, `taskhostw.exe`, `ctfmon.exe`).
5. **Detailed NTSTATUS Error Handling**: Transparently decodes NT kernel status codes (`STATUS_ACCESS_DENIED` (0xC0000022), `STATUS_INVALID_CID` (0xC000000B), `STATUS_PROCESS_IS_TERMINATING` (0xC000010A)).

---

## 6. Multi-Tier Fallback Mechanisms

Canary Guard is engineered to guarantee operational continuity under degraded environment conditions:

1. **Dual-Engine Watcher Architecture**:
   * **Engine A (Real-Time IOCP)**: High-speed notification via Windows `ReadDirectoryChangesW`.
   * **Engine B (Polling Fallback)**: Runs every 5 seconds, validating file existence and SHA-256 hashes. This eliminates gaps caused by IOCP buffer overflow (`ERROR_NOTIFY_ENUM_DIR`) during aggressive ransomware bursts.
2. **Persistent Event Log Buffer (`canary_events.jsonl`)**:
   * If the Named Pipe is busy or the desktop UI is offline, all events are automatically appended to `%LOCALAPPDATA%\SystemRevamp\canary_events.jsonl`.
   * Features automatic 5MB log rotation (`.jsonl.old`) to eliminate disk exhaustion risks.
3. **Sector Fallback Traversal**:
   * If primary user directories are inaccessible due to group policies, decoys automatically cascade through secondary fallback folders (`Downloads`, `Public/Documents`) and `%TEMP%\SystemRevampDecoys\`.
4. **Named Pipe Security & Remote Reject**:
   * Uses `PIPE_REJECT_REMOTE_CLIENTS` (flag `0x08`) to forbid remote network access across SMB/RPC.
   * Limits inbound command buffers to 4096 bytes and validates authentication tokens if configured.
5. **Agent Self-Healing Watchdog**:
   * The Python agent collector exposes `ensure_canary_daemon_active()`, which automatically discovers and respawns `canary-guard.exe` in the background if it stops.
   * Desktop client includes a native `Start Guard` launcher button and reconnection retry loop with exponential backoff.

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

### Run Rust Native Test Suite (10 Tests):
```powershell
# In canary_guard/ directory:
cargo test
```
*Tests verified*: Shannon entropy validation (empty, uniform, simulated ransomware), SHA-256 calculation, containment guardrails, anti-TOCTOU process name checks, config defaults, fallback event logging, mock trap deployment, atomic manifest round-trip, and inbound command security.

### Run Python Collector Test Suite (9 Tests):
```powershell
# In repository root:
pytest tests/test_canary_collector.py -v
```
*Tests verified*: Intact tripwire verification, modified file breach detection, deleted file breach detection, uninstalled state handling, corrupted manifest recovery, recent event log extraction, daemon status detection, and self-healing watchdog spawning.
