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
    pub containment_status: String,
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

/// Identifies the most likely culprit process modifying or accessing the canary
/// Uses a multi-tiered heuristic:
///   Tier 1: Non-whitelisted processes with active disk write bytes
///   Tier 2: Non-whitelisted processes with active CPU usage spike (> 5.0%)
///   Tier 3: Most recently started user process
pub fn identify_culprit_process(config: &CanaryConfig) -> Option<(u32, String, String, String)> {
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

    let culprit = identify_culprit_process(config);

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
        containment_status: "Uncontained".to_string(),
    }
}
