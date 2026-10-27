# Canary Guard Daemon (`canary-guard`)

<p align="center">
  <strong>Native High-Performance Cyber Deception, Zero-Gap Security & Anti-Ransomware Tripwire Engine</strong>
</p>

---

## Overview

`canary-guard` is a high-performance Windows background security daemon written in **Rust**. It implements the **Crumble Wall** perimeter defense for System Revamp v2.0:

* **Deception Technology**: Plants decoy files (`.kdbx`, `.xlsx`, `.secrets`) with early-alphabet naming prefixes (`_00_*`) in sensitive directories with `FILE_ATTRIBUTE_HIDDEN`.
* **Zero-Gap Dual-Engine Watcher**: Combines kernel filesystem event watching via Windows I/O Completion Ports (`ReadDirectoryChangesW`) with an asynchronous 5-second polling fallback loop (eliminating IOCP buffer overflow blind spots).
* **Shannon Entropy Analysis**: Detects ransomware mass-encryption by calculating byte entropy ($H(X) > 7.2$).
* **Anti-TOCTOU Process Containment**: Verifies process image path before calling `NtSuspendProcess` to prevent PID recycling race conditions.
* **Windows Named Pipe IPC**: Streams structured JSON events to Electron and Python over `\\.\pipe\SystemRevampCanary` with `PIPE_REJECT_REMOTE_CLIENTS`.
* **Multi-Tier Fallbacks**: Automatically falls back to `%LOCALAPPDATA%\SystemRevamp\canary_events.jsonl` with 5MB log rotation if IPC is unavailable, and cascades through secondary and temporary directories if target sectors are restricted.
* **Self-Healing Integration**: Supported by an automated Python agent watchdog (`ensure_canary_daemon_active`) and Electron launcher.

---

## Directory Structure

```
canary_guard/
├── bin/
│   └── canary-guard.exe        # Pre-compiled standalone release binary (819 KB)
├── src/
│   ├── lib.rs                  # Library module declarations
│   ├── main.rs                 # Daemon CLI entry point & lifecycle
│   ├── config.rs               # Guardrails, entropy thresholds & whitelist
│   ├── traps.rs                # Multi-tier decoy deployment, hidden attributes & atomic manifest
│   ├── forensics.rs            # Shannon entropy calculation & multi-tier PID resolution
│   ├── containment.rs          # Low-level Windows NT process suspension with anti-TOCTOU
│   ├── watcher.rs              # Dual-engine IOCP + 5s polling fallback monitoring
│   └── ipc.rs                  # Windows Named Pipe server (PIPE_REJECT_REMOTE_CLIENTS) & rotating log
├── tests/
│   └── canary_tests.rs         # Automated test suite (10 unit & integration tests)
├── .cargo/
│   └── config.toml             # Local build target configuration (routes outside OneDrive)
└── Cargo.toml                  # Package dependencies & metadata
```

---

## Quick Start

### 1. Compile From Source
```powershell
# Debug build & test (10 tests)
cargo test

# Optimized release binary
cargo build --release
```

### 2. Deploy Decoys Only (One-Shot)
```powershell
.\bin\canary-guard.exe --install-only
```

### 3. Run Background Daemon With Auto-Containment
```powershell
.\bin\canary-guard.exe --auto-contain --action suspend
```

### 4. Command Line Flags
* `--auto-contain`: Automatically suspends offending processes upon decoy modification.
* `--action <suspend|terminate>`: Sets containment mode (default: `suspend`).
* `--pipe <path>`: Specifies custom Named Pipe path.
* `--install-only`: Plants/verifies decoy tripwires and exits immediately.
* `--help`, `-h`: Shows the help menu.
