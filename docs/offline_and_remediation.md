# System Revamp v2.0 — Offline Air-Gapped Sync & Remediation Pipeline

<p align="center">
  <strong>Comprehensive Operational Guide for Air-Gapped University Labs, Offline Intelligence Synchronization, and Staged Enterprise Remediation</strong>
</p>

---

## 1. Air-Gapped Operational Challenges

High-security academic workstations, research laboratories, and defense-affiliated networks are frequently isolated from the public internet (air-gapped) to prevent unauthorized exfiltration and remote compromise. However, air-gapping introduces severe operational vulnerabilities:
- Workstations cannot query public vulnerability registries (OSV.dev, NVD 2.0).
- Package managers (`winget`, `apt`, `yum`) cannot reach vendor repositories for critical security patches.
- Threat intelligence feeds (VirusTotal) cannot be accessed directly.

System Revamp v2.0 resolves this paradox through an integrated **Cryptographically Signed Offline Intelligence Synchronization** framework and a **Centralized LAN Installer Cache**.

---

## 2. Air-Gapped Intelligence Synchronization Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Security Administrator
    participant Bastion as Online Bastion Server
    participant Media as Encrypted Transfer Media
    participant AirGap as Air-Gapped Fleet Server
    participant Endpoints as Air-Gapped Endpoints

    Admin->>Bastion: Trigger GET /api/v2/offline/export-intelligence-bundle
    Bastion->>Bastion: Query latest OSV.dev, NVD & VT Catalogs
    Bastion->>Bastion: Compute HMAC-SHA256 signature using DEVICE_SIGNING_KEY
    Bastion-->>Admin: Download `system_revamp_intel_bundle_YYYYMMDD.zip`
    
    Admin->>Media: Copy bundle to authenticated USB token
    Note over Admin,AirGap: Physical transfer through secure air-gap airlock

    Admin->>AirGap: Upload bundle via POST /api/v2/offline/import-intelligence-bundle
    AirGap->>AirGap: Verify HMAC signature using local DEVICE_SIGNING_KEY
    alt Signature Valid
        AirGap->>AirGap: Ingest CVE catalogs & threat reputations into fleet.db
        AirGap-->>Admin: 200 OK (Ingested N vulnerabilities & threat hashes)
    else Signature Invalid or Tampered
        AirGap-->>Admin: 403 Forbidden (Tampered bundle rejected)
    end

    Endpoints->>AirGap: Outbound telemetry & heartbeat
    AirGap-->>Endpoints: Real-time risk evaluation against newly updated offline catalogs
```

### 2.1 Anatomy of a Signed Intelligence Bundle

The exported archive contains two critical files:
1. **`manifest.json`**: UTF-8 encoded JSON payload containing:
   - `bundle_version`: Schema version (e.g., `"2.0.0"`).
   - `created_at`: UTC timestamp of bundle creation.
   - `vulnerabilities`: Complete list of known CVEs, affected package expressions, CVSS scores, and recommended patch versions.
   - `threats`: Cached binary SHA-256 reputations, VirusTotal malicious engine counts, and detection statuses.
2. **`signature.sig`**: Hexadecimal HMAC-SHA256 digest calculated strictly over the byte contents of `manifest.json`:
   $$\text{Signature} = \text{HMAC-SHA256}(\text{DEVICE\_SIGNING\_KEY}, \text{manifest.json})$$

Any modification of single bytes inside `manifest.json` causes instant signature verification failure upon import.

---

## 3. LAN Installer Cache Architecture

In air-gapped environments, endpoints cannot download updates from external CDNs. System Revamp provides an authoritative **LAN Installer Cache** directly within the Central Fleet Server.

```mermaid
flowchart LR
    Admin["Administrator Console"] -->|Upload Installer Binary| Server["Central Fleet Server<br/>(:8000)"]
    Server --> Storage[("Installer Storage<br/>server_data/installers/<br/>SHA-256 Verification")]
    
    Endpoint["Managed Endpoint<br/>(Air-Gapped Lab PC)"] -->|Poll Dispatched Command| Server
    Server -->|Deploy LAN Installer URL| Endpoint
    Endpoint -->|Silent Execution| Install["Silent Execution via<br/>winget / installer args"]
```

### 3.1 Managing Cached Installers
1. **Upload**: Administrators upload verified `.msi`, `.exe`, or `.deb` packages via the Admin Console (**Settings** $\rightarrow$ **Cached Installers**) or API:
   ```bash
   curl -X POST "https://fleet-server/api/v2/offline/installers/upload" \
     -H "Authorization: Bearer <TOKEN>" \
     -F "app_name=Node.js" \
     -F "version=22.9.0" \
     -F "installer_file=@node-v22.9.0-x64.msi"
   ```
2. **Integrity Validation**: The server computes the SHA-256 hash upon ingestion and registers the record in the `installer_cache` database table.
3. **Distribution**: When remediation commands are dispatched, endpoints retrieve installation assets directly from the high-speed local network cache.

---

## 4. Staged Enterprise Remediation Pipeline

Automated software upgrades in large computer fleets carry significant operational risk: untested versions can break specialized lab software, conflict with graphics drivers, or disrupt scheduled student exams.

System Revamp enforces a **Staged Remediation Pipeline** with cryptographic safeguards, dry-run simulations, and multi-tier approval workflows.

```mermaid
flowchart TD
    Select["1. Target Selection & Scope<br/>(Single Workstation / Lab / Fleet)"] --> Config["2. Command Configuration<br/>(Package ID, Driver Scan, Rescan)"]
    Config --> DryRun{"3. Dry-Run Simulation?"}
    
    DryRun -- "Yes (Recommended)" --> Preview["Generate Non-Mutating Preview<br/>• Exact subprocess command line<br/>• Affected package versions<br/>• Zero system modifications"]
    Preview --> Approve{"4. Require Admin Approval?"}
    
    DryRun -- "No (Live Mode)" --> Approve
    
    Approve -- "Yes" --> Gate["Approval Gate: Pending Review<br/>(SuperAdmin / OrgAdmin sign-off)"]
    Gate --> Sign["5. Cryptographic Command Signing<br/>(HMAC-SHA256 via DEVICE_SIGNING_KEY)"]
    Approve -- "No (Pre-authorized)" --> Sign
    
    Sign --> Queue["6. Command Queued in Central Server"]
    Queue --> AgentPoll["7. Endpoint Agent Polls Command<br/>(GET /api/v2/agent/commands)"]
    AgentPoll --> VerifySig{"8. Verify Signature?"}
    
    VerifySig -- "Tampered / Invalid" --> Reject["Reject & Log Security Alert"]
    VerifySig -- "Valid" --> Execute["9. Subprocess Execution<br/>(winget / pnputil / Enable-PnpDevice)"]
    Execute --> Result["10. Report Output & Terminal Log<br/>(POST /api/v2/agent/commands/result)"]
    Result --> Audit["11. Permanent Audit Log Entry"]
```

---

### 4.1 Allowlisted Remediation Commands

To prevent remote code execution (RCE) vulnerabilities, the server schema strictly enforces an allowlist of 5 atomic operations:

| Command Identifier | Subsystem | Action Performed | Parameters Required |
|---|---|---|---|
| `rescan` | Agent Core | Requests immediate baseline software, driver, and system spec collection. | None |
| `scan-drivers` | PnP Diagnostics | Invokes native `pnputil /scan-devices` to discover newly connected hardware. | None |
| `enable-device` | Hardware Manager | Invokes `Enable-PnpDevice -InstanceId <ID>` to re-enable disabled components. | `device_id` (String) |
| `upgrade-package` | Software Manager | Executes silent package upgrade via Windows Package Manager (`winget`). | `package_id` (Winget ID) |
| `run-protection-scan` | Threat Protection | Triggers immediate SHA-256 computation and Authenticode signature audit. | None |

---

### 4.2 Parameter Sanitization & Shell Injection Prevention

All parameters passed into command endpoints (`/api/v2/commands/queue`) undergo strict regex sanitization:
- **Rejected Metacharacters**: Any parameter containing `;`, `|`, `` ` ``, `$`, `>`, `<`, `\r`, `\n`, or `&&` is immediately rejected with HTTP `400 Bad Request`.
- **Subprocess Safety**: The endpoint agent executes all system calls using Python's `subprocess.run(list_of_args, shell=False)` with deterministic timeouts (15s to 300s), ensuring arguments cannot break out into shell execution contexts.

---

### 4.3 Cryptographic Command Signing

Every command dispatched by the server is signed using the server's private `DEVICE_SIGNING_KEY`:

$$\text{Command Signature} = \text{HMAC-SHA256}(\text{DEVICE\_SIGNING\_KEY}, \text{command\_id} + \text{command\_type} + \text{params\_json})$$

When the endpoint agent polls `/api/v2/agent/commands`, it recalculates the HMAC digest. If an adversary attempts to inject unauthorized commands via a Man-in-the-Middle (MitM) proxy, the agent rejects execution and reports a cryptographic tampering alert.

---

### 4.4 Staged Rollout Pipeline & Phased Execution

Enterprise software and driver updates are executed through an automated 5-stage staged rollout pipeline designed to prevent mass outages:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as System Administrator
    participant UI as Admin Console (React)
    participant Server as Fleet Server (:8000)
    participant DB as fleet.db (Commands)
    participant Pilot as Pilot Workstations (20%)
    participant Fleet as Fleet Workstations (80%)

    Note over Admin,UI: Stage 1: Candidate Discovery (winget upgrade)
    Admin->>UI: Select Outdated Application (e.g. Git.Git 2.45.1 -> 2.47.0)
    UI->>Admin: Preview Target Workstations & Versions

    Note over Admin,UI: Stage 2: Dry-Run Simulation
    Admin->>UI: Click "Generate Dry-Run Preview"
    UI->>Server: POST /api/v2/commands/queue (dry_run: true)
    Server-->>UI: Simulated command parameters, flags & affected endpoints

    Note over Admin,UI: Stage 3: Policy Authorization & Cryptographic Signing
    Admin->>UI: Authorize Upgrade Policy (SuperAdmin / OrgAdmin)
    UI->>Server: POST /api/v2/commands/queue (dry_run: false)
    Server->>Server: HMAC-SHA256 Sign Commands for Pilot & Fleet
    Server->>DB: Persist queued commands with device targets

    Note over Pilot,Fleet: Stage 4: Phased Execution (Pilot 20% -> Fleet 80%)
    Pilot->>Server: GET /api/v2/agent/commands
    Server-->>Pilot: Dispatched Command (Status: Dispatched)
    Pilot->>Pilot: Verify HMAC Signature & Execute `winget upgrade --id ...`
    Pilot->>Server: POST /api/v2/agent/commands/result (exit_code, log, duration)
    Server->>DB: Update Command Status to Completed / Failed

    Note over UI,Server: Stage 5: Live Diagnostics & Auto-Refresh
    loop Every 3 seconds (or SSE)
        UI->>Server: GET /api/v2/admin/commands/staged-status
        Server-->>UI: Real-time progress %, device states & log snippets
    end

    alt Pilot Phase Successful
        Fleet->>Server: Poll and execute remaining 80% fleet upgrade
    else Pilot Phase Failed
        Server->>Server: Halt rollout pipeline, flag diagnostic log snippet
    end
```

#### 1. Candidate Discovery via Native `winget upgrade`
The endpoint agent actively queries native Windows Package Manager (`winget upgrade --include-unknown`) during baseline scans. Packages with verified upstream versions newer than the locally installed version are reported in telemetry (`available_version`, `winget_id`). The server's `risk_engine` tags these as `risk_level: High` or `Critical`. The Admin Console (`/api/v2/admin/fleet/software?risk_filter=outdated`) filters out any fully up-to-date applications (`installed_version == available_version`), ensuring administrators only review actionable candidates.

#### 2. Non-Mutating Dry-Run Diff Preview
When an administrator stages an upgrade, the pipeline performs a dry-run simulation first (`POST /api/v2/commands/queue` with `dry_run: true`). The agent generates an exact diff of planned actions, including target binary arguments (`--exact --silent --accept-source-agreements --accept-package-agreements`), without invoking mutation or file writes.

#### 3. Role-Based Policy Authorization & HMAC Signing
Multi-tier gate requiring SuperAdmin or OrgAdmin authorization. Upon approval, the server signs each command using `DEVICE_SIGNING_KEY` with HMAC-SHA256 over `command_id + command_type + params_json`.

#### 4. Phased Execution Deployment (Pilot 20% vs Fleet 80%)
- **Phase 1: Pilot Canary (20% of selected targets, min 1 device)**: Dispatched first to detect early regressions, crashes, or installer incompatibilities.
- **Phase 2: Full Fleet (Remaining 80%)**: Dispatched automatically or upon manual operator sign-off once the pilot group achieves healthy terminal statuses.
- **Live Command Reporting**: The agent polls `/api/v2/agent/commands`, executes the command via `subprocess.run`, and posts terminal execution logs, exit codes, and durations back to `/api/v2/agent/commands/result`. The admin UI reflects live progress and individual device log snippets via automatic real-time polling (every 3 seconds).

---

### 4.5 Live Diagnostics & Operational Failure Modes

System Revamp provides transparent diagnostic feedback directly in the Admin Console when endpoint remediation commands encounter platform or permission constraints:

#### 1. Administrator Elevation Requirements (Exit Code `1` / `0x8a150006`)
- **Root Cause**: Enterprise and system-wide applications installed in `%ProgramFiles%` or modifying system-wide registry hives (`HKLM`) require administrative rights during silent upgrades.
- **Agent Diagnostic**: If the agent daemon is running under a standard unprivileged user session, native `winget` exits with code `1` or Windows HRESULT `0x8a150006` (`Installer requires administrator privilege`).
- **Remediation**: Run the agent service elevated via Windows Service (`LocalSystem`) or launch the daemon from an elevated command prompt:
  ```powershell
  Start-Process powershell -Verb RunAs -ArgumentList "python -m agent.main run-daemon"
  ```
- **Console Reflection**: The Staged Remediation interface immediately flags the device as `Failed`, displays the terminal output snippet, and retains the exact exit code for operator review.

#### 2. Already-Latest Detection (Exit Code `0x8a150009`)
- **Root Cause**: If a package was updated out-of-band by the operating system, a background auto-updater, or a user, `winget` returns `No newer package versions found` (`0x8a150009`).
- **Agent Handling**: The agent captures this output safely, avoids unneeded network transfers or package corruption, and synchronizes the newest version back to the central server during the subsequent baseline telemetry cycle.

#### 3. Transparent Terminal Status Tracking
Commands transition through explicit lifecycles:
$$\text{Pending} \longrightarrow \text{Dispatched} \longrightarrow \begin{cases} \text{Completed} & (\text{exit\_code} = 0) \\ \text{Failed} & (\text{exit\_code} \ne 0) \end{cases}$$
The Staged Remediation dashboard computes real-time phase completion percentages based on finished terminal states without requiring manual browser page refreshes.

