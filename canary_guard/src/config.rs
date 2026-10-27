use serde::{Deserialize, Serialize};
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanaryConfig {
    /// Windows Named Pipe path for IPC broadcast
    pub pipe_name: String,

    /// Whether to automatically suspend/terminate rogue processes that trip canaries
    pub auto_contain: bool,

    /// Action to take on auto-containment: "suspend" (default) or "terminate"
    pub containment_action: String,

    /// Shannon entropy threshold (0.0 - 8.0). Files > 7.2 after write indicate high entropy / encryption
    pub entropy_threshold: f64,

    /// Substring or prefix for bait files to appear first alphabetically in folders
    pub canary_prefix: String,

    /// List of primary target directories to place and watch canaries
    pub target_directories: Vec<PathBuf>,

    /// List of fallback directories if primary sectors are inaccessible or restricted
    pub fallback_directories: Vec<PathBuf>,

    /// Process names to never kill/suspend (system-critical guardrails)
    pub critical_system_processes: Vec<String>,

    /// Optional authentication token for mutating commands over Named Pipe
    pub auth_token: Option<String>,
}

impl Default for CanaryConfig {
    fn default() -> Self {
        let mut dirs = Vec::new();
        let mut fallback_dirs = Vec::new();

        if let Some(user_profile) = std::env::var_os("USERPROFILE") {
            let base = PathBuf::from(user_profile);
            dirs.push(base.join("Documents"));
            dirs.push(base.join("Desktop"));
            dirs.push(base.join("Pictures"));
            fallback_dirs.push(base.join("Downloads"));
        }

        if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
            dirs.push(PathBuf::from(local_app_data).join("SystemRevamp").join("Decoys"));
        }

        // Public & Temp fallbacks
        if let Some(public_profile) = std::env::var_os("PUBLIC") {
            fallback_dirs.push(PathBuf::from(public_profile).join("Documents"));
        }
        fallback_dirs.push(std::env::temp_dir().join("SystemRevampDecoys"));

        Self {
            pipe_name: r"\\.\pipe\SystemRevampCanary".to_string(),
            auto_contain: false,
            containment_action: "suspend".to_string(),
            entropy_threshold: 7.20,
            canary_prefix: "_00_".to_string(),
            target_directories: dirs,
            fallback_directories: fallback_dirs,
            critical_system_processes: vec![
                "system".to_string(),
                "registry".to_string(),
                "smss.exe".to_string(),
                "csrss.exe".to_string(),
                "wininit.exe".to_string(),
                "services.exe".to_string(),
                "lsass.exe".to_string(),
                "winlogon.exe".to_string(),
                "explorer.exe".to_string(),
                "svchost.exe".to_string(),
                "dwm.exe".to_string(),
                "spoolsv.exe".to_string(),
                "conhost.exe".to_string(),
                "fontdrvhost.exe".to_string(),
                "sihost.exe".to_string(),
                "taskhostw.exe".to_string(),
                "ctfmon.exe".to_string(),
                "canary-guard.exe".to_string(),
            ],
            auth_token: None,
        }
    }
}
