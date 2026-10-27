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

/// Opens a file with shared read/write access so locked files under active tampering can be examined
pub fn open_file_shared(path: &Path) -> std::io::Result<File> {
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        // FILE_SHARE_READ (1) | FILE_SHARE_WRITE (2) | FILE_SHARE_DELETE (4) = 7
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
pub fn identify_culprit_process(config: &CanaryConfig) -> Option<(u32, String, String, String)> {
    let mut sys = System::new_all();
    sys.refresh_processes();

    let my_pid = std::process::id();

    // Look for processes with active disk write activity that aren't whitelisted
    let mut candidates: Vec<_> = sys
        .processes()
        .iter()
        .filter(|(pid, proc)| {
            let pid_u32 = pid.as_u32();
            if pid_u32 == my_pid || pid_u32 <= 4 {
                return false;
            }

            let name = proc.name().to_lowercase();
            for whitelist in &config.critical_system_processes {
                if name == whitelist.to_lowercase() {
                    return false;
                }
            }

            true
        })
        .collect();

    // Sort by disk write activity or CPU usage descending
    candidates.sort_by(|a, b| {
        let disk_a = a.1.disk_usage().written_bytes;
        let disk_b = b.1.disk_usage().written_bytes;
        disk_b.cmp(&disk_a)
    });

    if let Some((pid, proc)) = candidates.first() {
        let pid_u32 = pid.as_u32();
        let name = proc.name().to_string();
        let exe = proc
            .exe()
            .map(|p| p.to_string_lossy().to_string())
            .unwrap_or_default();
        let cmd = proc.cmd().join(" ");

        Some((pid_u32, name, exe, cmd))
    } else {
        None
    }
}

pub fn build_incident(
    trap: &CanaryTrap,
    event_kind: &str,
    config: &CanaryConfig,
) -> CanaryIncident {
    let entropy = calculate_file_entropy(&trap.path);
    let is_entropy_spike = entropy >= config.entropy_threshold;

    let mut resolved_event = event_kind.to_string();
    if is_entropy_spike && event_kind == "Modified" {
        resolved_event = "Encrypted (High Entropy)".to_string();
    }

    let culprit = identify_culprit_process(config);

    let (culprit_pid, culprit_process_name, culprit_executable_path, culprit_cmdline) = match culprit {
        Some((pid, name, exe, cmd)) => (Some(pid), Some(name), Some(exe), Some(cmd)),
        None => (None, None, None, None),
    };

    CanaryIncident {
        incident_id: format!(
            "inc-{}",
            hex::encode(sha2::Sha256::digest(Utc::now().to_rfc3339().as_bytes()))[..12].to_string()
        ),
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
