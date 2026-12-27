use crate::config::CanaryConfig;
use crate::traps::{CanaryTier, CanaryTrap};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use sha2::Digest;
use std::fs::File;
use std::io::Read;
use std::path::{Path, PathBuf};
use sysinfo::System;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanaryIncident {
    pub incident_id: String,
    pub timestamp: String,
    pub canary_id: String,
    pub filename: String,
    pub file_path: PathBuf,
    pub tier: CanaryTier,
    pub event_kind: String,
    pub shannon_entropy: f64,
    pub is_entropy_spike: bool,
    pub culprit_pid: Option<u32>,
    pub culprit_process_name: Option<String>,
    pub culprit_executable_path: Option<String>,
    pub culprit_cmdline: Option<String>,
    #[serde(default = "default_attribution_source")]
    pub attribution_source: String,
    pub containment_status: String,
}

fn default_attribution_source() -> String {
    "unknown".to_string()
}

/// Computes the Shannon entropy of a byte slice: H(X) = -sum( P(x) * log2(P(x)) )
/// Output range: 0.0 (uniform/repetitive) to 8.0 (completely random / encrypted)
pub fn calculate_shannon_entropy(bytes: &[u8]) -> f64 {
    if bytes.is_empty() {
        return 0.0;
    }

    let mut frequencies = [0u64; 256];
    for &byte in bytes {
        frequencies[byte as usize] += 1;
    }

    let len = bytes.len() as f64;
    let mut entropy = 0.0;

    for &count in &frequencies {
        if count > 0 {
            let p = (count as f64) / len;
            entropy -= p * p.log2();
        }
    }

    entropy
}

/// Opens a file with shared read/write access and retry backoff for locked files
pub fn open_file_shared(path: &Path) -> std::io::Result<File> {
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        // FILE_SHARE_READ (1) | FILE_SHARE_WRITE (2) | FILE_SHARE_DELETE (4) = 7
        for attempt in 0..3 {
            let res = std::fs::OpenOptions::new()
                .read(true)
                .share_mode(7)
                .open(path);
            if res.is_ok() {
                return res;
            }
            if attempt < 2 {
                std::thread::sleep(std::time::Duration::from_millis(20 * (attempt + 1) as u64));
            }
        }
        std::fs::OpenOptions::new()
            .read(true)
            .share_mode(7)
            .open(path)
    }
    #[cfg(not(windows))]
    {
        File::open(path)
    }
}

pub fn calculate_file_entropy(path: &Path) -> f64 {
    if !path.exists() {
        return 0.0;
    }

    if let Ok(mut file) = open_file_shared(path) {
        let mut buffer = Vec::new();
        // Sample up to 1 MB for high-accuracy entropy calculation
        let mut take = (&mut file).take(1024 * 1024);
        if take.read_to_end(&mut buffer).is_ok() && !buffer.is_empty() {
            return calculate_shannon_entropy(&buffer);
        }
    }
    0.0
}

/// Queries the Windows Restart Manager API (rstrtmgr.dll) to identify the exact
/// process holding an open handle to the tripped canary trap file.
#[cfg(windows)]
pub fn find_culprit_via_restart_manager(
    path: &Path,
    config: &CanaryConfig,
) -> Option<(u32, String, String, String)> {
    use std::os::windows::ffi::OsStrExt;
    use windows::core::s;
    use windows::Win32::Foundation::FILETIME;
    use windows::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryA};

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct RmUniqueProcess {
        dw_process_id: u32,
        process_start_time: FILETIME,
    }

    #[repr(C)]
    #[derive(Clone, Copy)]
    struct RmProcessInfo {
        process: RmUniqueProcess,
        str_app_name: [u16; 256],
        str_service_short_name: [u16; 64],
        application_type: u32,
        app_status: u32,
        ts_session_id: u32,
        b_restartable: i32,
    }

    type RmStartSessionFn = unsafe extern "system" fn(*mut u32, u32, *mut u16) -> u32;
    type RmRegisterResourcesFn = unsafe extern "system" fn(
        u32,
        u32,
        *const *const u16,
        u32,
        *const std::ffi::c_void,
        u32,
        *const *const u16,
    ) -> u32;
    type RmGetListFn = unsafe extern "system" fn(
        u32,
        *mut u32,
        *mut u32,
        *mut RmProcessInfo,
        *mut u32,
    ) -> u32;
    type RmEndSessionFn = unsafe extern "system" fn(u32) -> u32;

    if !path.exists() {
        return None;
    }

    unsafe {
        let dll = LoadLibraryA(s!("rstrtmgr.dll")).ok()?;
        let p_start: RmStartSessionFn =
            std::mem::transmute(GetProcAddress(dll, s!("RmStartSession"))?);
        let p_reg: RmRegisterResourcesFn =
            std::mem::transmute(GetProcAddress(dll, s!("RmRegisterResources"))?);
        let p_get: RmGetListFn = std::mem::transmute(GetProcAddress(dll, s!("RmGetList"))?);
        let p_end: RmEndSessionFn = std::mem::transmute(GetProcAddress(dll, s!("RmEndSession"))?);

        let mut session_handle: u32 = 0;
        let mut session_key = [0u16; 64];
        if p_start(&mut session_handle, 0, session_key.as_mut_ptr()) != 0 {
            return None;
        }

        let wide_path: Vec<u16> = path
            .as_os_str()
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let files = [wide_path.as_ptr()];

        if p_reg(
            session_handle,
            1,
            files.as_ptr(),
            0,
            std::ptr::null(),
            0,
            std::ptr::null(),
        ) != 0
        {
            let _ = p_end(session_handle);
            return None;
        }

        let mut n_proc_needed: u32 = 0;
        let mut n_proc: u32 = 10;
        let mut proc_info: Vec<RmProcessInfo> = vec![std::mem::zeroed(); n_proc as usize];
        let mut reboot_reasons: u32 = 0;
        const ERROR_MORE_DATA: u32 = 234;

        let mut res = p_get(
            session_handle,
            &mut n_proc_needed,
            &mut n_proc,
            proc_info.as_mut_ptr(),
            &mut reboot_reasons,
        );

        // Resize buffer and retry when more than 10 processes hold handles
        for _ in 0..3 {
            if res != ERROR_MORE_DATA || n_proc_needed == 0 {
                break;
            }
            let target_len = (n_proc_needed as usize).saturating_add(4);
            proc_info = vec![std::mem::zeroed(); target_len];
            n_proc = target_len as u32;
            res = p_get(
                session_handle,
                &mut n_proc_needed,
                &mut n_proc,
                proc_info.as_mut_ptr(),
                &mut reboot_reasons,
            );
        }

        let _ = p_end(session_handle);

        if res == 0 && n_proc > 0 {
            let my_pid = std::process::id();
            let mut sys = System::new_all();
            sys.refresh_processes();

            for i in 0..n_proc as usize {
                let pid = proc_info[i].process.dw_process_id;
                if pid <= 4 || pid == my_pid {
                    continue;
                }

                let mut name_end = 0;
                while name_end < proc_info[i].str_app_name.len()
                    && proc_info[i].str_app_name[name_end] != 0
                {
                    name_end += 1;
                }
                let app_name = String::from_utf16_lossy(&proc_info[i].str_app_name[..name_end]);

                let is_whitelisted = config
                    .critical_system_processes
                    .iter()
                    .any(|wl| wl.eq_ignore_ascii_case(&app_name));

                if is_whitelisted {
                    continue;
                }

                let sys_proc = sys.process(sysinfo::Pid::from_u32(pid));
                let resolved_name = sys_proc
                    .map(|p| p.name().to_string())
                    .unwrap_or(app_name);
                let exe_path = sys_proc
                    .and_then(|p| p.exe())
                    .map(|p| p.to_string_lossy().to_string())
                    .unwrap_or_default();
                let cmdline = sys_proc.map(|p| p.cmd().join(" ")).unwrap_or_default();

                return Some((pid, resolved_name, exe_path, cmdline));
            }
        }
    }

    None
}

#[cfg(not(windows))]
pub fn find_culprit_via_restart_manager(
    _path: &Path,
    _config: &CanaryConfig,
) -> Option<(u32, String, String, String)> {
    None
}

/// Identifies the culprit process and reports which attribution source matched:
/// "restart_manager" (high-confidence open handle), "heuristic" (low-confidence fallback), or "none".
pub fn identify_culprit_with_source(
    file_path: &Path,
    config: &CanaryConfig,
) -> (Option<(u32, String, String, String)>, &'static str) {
    // 1. Authoritative: Inspect exact file handle via Restart Manager API
    #[cfg(windows)]
    {
        if let Some(culprit) = find_culprit_via_restart_manager(file_path, config) {
            return (Some(culprit), "restart_manager");
        }
    }

    // 2. Fallback: command-line match & short-window I/O write-delta correlation (alert-only)
    if let Some(culprit) = identify_culprit_by_io_delta(file_path, config) {
        return (Some(culprit), "io_delta_heuristic");
    }

    (None, "none")
}

/// Identifies the culprit process by combining Windows Restart Manager handle
/// inspection with short-window I/O write-delta correlation fallback.
pub fn identify_culprit_process_for_file(
    file_path: &Path,
    config: &CanaryConfig,
) -> Option<(u32, String, String, String)> {
    identify_culprit_with_source(file_path, config).0
}

/// Backward-compatible alias
pub fn identify_culprit_process(config: &CanaryConfig) -> Option<(u32, String, String, String)> {
    identify_culprit_process_heuristic(config)
}

/// Closed-handle fallback: matches direct cmdline references to the canary file,
/// then ranks non-allowlisted processes by write-byte delta over an 80ms window
/// (instead of cumulative lifetime bytes). Always tagged as low-confidence alert-only.
pub fn identify_culprit_by_io_delta(
    file_path: &Path,
    config: &CanaryConfig,
) -> Option<(u32, String, String, String)> {
    use std::collections::HashMap;

    let mut sys = System::new_all();
    sys.refresh_processes();

    let my_pid = std::process::id();
    let is_whitelisted = |name: &str| -> bool {
        let clean = name.to_lowercase();
        config.critical_system_processes.iter().any(|wl| clean == wl.to_lowercase())
    };

    let target_name = file_path
        .file_name()
        .map(|f| f.to_string_lossy().to_lowercase())
        .unwrap_or_default();
    let target_full = file_path.to_string_lossy().to_lowercase();

    // Baseline write counters + check for explicit cmdline reference to decoy path
    let mut baseline_writes: HashMap<u32, u64> = HashMap::new();
    for (pid, proc) in sys.processes() {
        let pid_u32 = pid.as_u32();
        if pid_u32 <= 4 || pid_u32 == my_pid || is_whitelisted(proc.name()) {
            continue;
        }
        let cmdline = proc.cmd().join(" ");
        let cmd_lower = cmdline.to_lowercase();
        if !target_name.is_empty() && (cmd_lower.contains(&target_full) || cmd_lower.contains(&target_name)) {
            return Some((
                pid_u32,
                proc.name().to_string(),
                proc.exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
                cmdline,
            ));
        }
        baseline_writes.insert(pid_u32, proc.disk_usage().written_bytes);
    }

    // Short-window delta sample (80ms)
    std::thread::sleep(std::time::Duration::from_millis(80));
    sys.refresh_processes();

    let mut best_delta: Option<(u64, u32, String, String, String)> = None;
    for (pid, proc) in sys.processes() {
        let pid_u32 = pid.as_u32();
        if pid_u32 <= 4 || pid_u32 == my_pid || is_whitelisted(proc.name()) {
            continue;
        }
        let prev = baseline_writes.get(&pid_u32).copied().unwrap_or(0);
        let curr = proc.disk_usage().written_bytes;
        let delta = curr.saturating_sub(prev);
        if delta > 0 {
            let replace = match &best_delta {
                Some((best, _, _, _, _)) => delta > *best,
                None => true,
            };
            if replace {
                best_delta = Some((
                    delta,
                    pid_u32,
                    proc.name().to_string(),
                    proc.exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
                    proc.cmd().join(" "),
                ));
            }
        }
    }

    if let Some((_, pid, name, exe, cmd)) = best_delta {
        return Some((pid, name, exe, cmd));
    }

    identify_culprit_process_heuristic(config)
}

/// Heuristic-based process identification fallback
pub fn identify_culprit_process_heuristic(config: &CanaryConfig) -> Option<(u32, String, String, String)> {
    let mut sys = System::new_all();
    sys.refresh_processes();

    let my_pid = std::process::id();

    let is_whitelisted = |name: &str| -> bool {
        let clean = name.to_lowercase();
        for wl in &config.critical_system_processes {
            if clean == wl.to_lowercase() {
                return true;
            }
        }
        false
    };

    let mut eligible_processes: Vec<_> = sys
        .processes()
        .iter()
        .filter(|(pid, proc)| {
            let pid_u32 = pid.as_u32();
            if pid_u32 <= 4 || pid_u32 == my_pid {
                return false;
            }
            let name = proc.name().to_lowercase();
            if is_whitelisted(&name) {
                return false;
            }
            true
        })
        .collect();

    if eligible_processes.is_empty() {
        return None;
    }

    // Heuristic 1: Processes with non-zero disk write activity
    let mut disk_writers: Vec<_> = eligible_processes
        .iter()
        .filter(|(_, p)| p.disk_usage().written_bytes > 0)
        .cloned()
        .collect();

    if !disk_writers.is_empty() {
        disk_writers.sort_by(|a, b| {
            b.1.disk_usage().written_bytes.cmp(&a.1.disk_usage().written_bytes)
        });
        let (pid, proc) = disk_writers[0];
        return Some((
            pid.as_u32(),
            proc.name().to_string(),
            proc.exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
            proc.cmd().join(" "),
        ));
    }

    // Heuristic 2: Processes with active CPU usage (> 5.0%)
    let mut cpu_active: Vec<_> = eligible_processes
        .iter()
        .filter(|(_, p)| p.cpu_usage() > 5.0)
        .cloned()
        .collect();

    if !cpu_active.is_empty() {
        cpu_active.sort_by(|a, b| {
            b.1.cpu_usage().partial_cmp(&a.1.cpu_usage()).unwrap_or(std::cmp::Ordering::Equal)
        });
        let (pid, proc) = cpu_active[0];
        return Some((
            pid.as_u32(),
            proc.name().to_string(),
            proc.exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
            proc.cmd().join(" "),
        ));
    }

    // Heuristic 3: Most recently started user process
    eligible_processes.sort_by(|a, b| {
        b.1.start_time().cmp(&a.1.start_time())
    });

    let (pid, proc) = eligible_processes[0];
    Some((
        pid.as_u32(),
        proc.name().to_string(),
        proc.exe().map(|p| p.to_string_lossy().to_string()).unwrap_or_default(),
        proc.cmd().join(" "),
    ))
}

pub fn build_incident(
    trap: &CanaryTrap,
    event_kind: &str,
    config: &CanaryConfig,
) -> CanaryIncident {
    let entropy = calculate_file_entropy(&trap.path);
    let is_entropy_spike = entropy >= config.entropy_threshold;

    let mut resolved_event = event_kind.to_string();
    if !trap.path.exists() {
        resolved_event = "Deleted / Wiped".to_string();
    } else if is_entropy_spike && event_kind == "Modified" {
        resolved_event = "Encrypted (High Entropy)".to_string();
    }

    let (culprit, attribution_source) = identify_culprit_with_source(&trap.path, config);

    let (culprit_pid, culprit_process_name, culprit_executable_path, culprit_cmdline) = match culprit {
        Some((pid, name, exe, cmd)) => (Some(pid), Some(name), Some(exe), Some(cmd)),
        None => (None, None, None, None),
    };

    let incident_salt = format!("{}-{}-{}", Utc::now().to_rfc3339(), trap.id, trap.filename);
    let incident_hash = hex::encode(sha2::Sha256::digest(incident_salt.as_bytes()));

    CanaryIncident {
        incident_id: format!("inc-{}", &incident_hash[..12]),
        timestamp: Utc::now().to_rfc3339(),
        canary_id: trap.id.clone(),
        filename: trap.filename.clone(),
        file_path: trap.path.clone(),
        tier: trap.tier.clone(),
        event_kind: resolved_event,
        shannon_entropy: (entropy * 100.0).round() / 100.0,
        is_entropy_spike,
        culprit_pid,
        culprit_process_name,
        culprit_executable_path,
        culprit_cmdline,
        attribution_source: attribution_source.to_string(),
        containment_status: "Uncontained".to_string(),
    }
}
