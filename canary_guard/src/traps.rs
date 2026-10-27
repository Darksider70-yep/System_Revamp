use crate::config::CanaryConfig;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum CanaryTier {
    OuterRansomware,
    CredentialVault,
    PersistenceDecoy,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CanaryTrap {
    pub id: String,
    pub filename: String,
    pub path: PathBuf,
    pub tier: CanaryTier,
    pub expected_sha256: String,
    pub original_size: u64,
    pub created_at: String,
}

/// Computes SHA256 with 3 retries and exponential backoff to handle active malware file locks
pub fn calculate_sha256(path: &Path) -> Option<String> {
    if !path.is_file() {
        return None;
    }

    for attempt in 0..3 {
        let open_res = {
            #[cfg(windows)]
            {
                use std::os::windows::fs::OpenOptionsExt;
                // FILE_SHARE_READ (1) | FILE_SHARE_WRITE (2) | FILE_SHARE_DELETE (4) = 7
                fs::OpenOptions::new().read(true).share_mode(7).open(path)
            }
            #[cfg(not(windows))]
            {
                File::open(path)
            }
        };

        if let Ok(mut file) = open_res {
            let mut hasher = Sha256::new();
            let mut buffer = [0u8; 65536];

            while let Ok(bytes_read) = file.read(&mut buffer) {
                if bytes_read == 0 {
                    break;
                }
                hasher.update(&buffer[..bytes_read]);
            }
            return Some(hex::encode(hasher.finalize()));
        }

        if attempt < 2 {
            std::thread::sleep(std::time::Duration::from_millis(25 * (attempt + 1) as u64));
        }
    }

    None
}

#[cfg(windows)]
fn set_hidden_attribute(path: &Path) {
    use std::ffi::OsStr;
    use std::os::windows::ffi::OsStrExt;
    use windows::core::PCWSTR;
    use windows::Win32::Storage::FileSystem::{SetFileAttributesW, FILE_ATTRIBUTE_HIDDEN};

    let path_wide: Vec<u16> = OsStr::new(path.as_os_str())
        .encode_wide()
        .chain(std::iter::once(0))
        .collect();
    unsafe {
        let _ = SetFileAttributesW(PCWSTR(path_wide.as_ptr()), FILE_ATTRIBUTE_HIDDEN);
    }
}

pub fn deploy_mock_file(path: &Path, tier: CanaryTier, content: &[u8]) -> Option<CanaryTrap> {
    if !path.exists() {
        if let Some(parent) = path.parent() {
            if let Err(e) = fs::create_dir_all(parent) {
                eprintln!("[!] Warning: Could not create decoy directory {:?}: {:?}", parent, e);
                return None;
            }
        }
        match File::create(path) {
            Ok(mut file) => {
                if let Err(e) = file.write_all(content) {
                    eprintln!("[!] Warning: Failed to write decoy payload to {:?}: {:?}", path, e);
                    return None;
                }
                if let Err(e) = file.flush() {
                    eprintln!("[!] Warning: Failed to flush decoy file {:?}: {:?}", path, e);
                    return None;
                }
            }
            Err(e) => {
                eprintln!("[!] Warning: Could not create decoy file at {:?}: {:?}", path, e);
                return None;
            }
        }

        #[cfg(windows)]
        set_hidden_attribute(path);
    }

    let hash = calculate_sha256(path)?;
    let metadata = fs::metadata(path).ok()?;
    let filename = path.file_name()?.to_string_lossy().to_string();

    Some(CanaryTrap {
        id: format!("canary-{}", hex::encode(&hash.as_bytes()[..4])),
        filename,
        path: path.to_path_buf(),
        tier,
        expected_sha256: hash,
        original_size: metadata.len(),
        created_at: Utc::now().to_rfc3339(),
    })
}

pub fn deploy_all_traps(config: &CanaryConfig) -> Vec<CanaryTrap> {
    let mut deployed = Vec::new();

    let deploy_baits_to_dir = |dir: &Path| -> Vec<CanaryTrap> {
        let mut results = Vec::new();
        if !dir.exists() {
            let _ = fs::create_dir_all(dir);
        }

        if dir.exists() {
            // Bait 1: Mock Credentials Vault
            let bait1 = dir.join(format!("{}_finances_and_passwords.kdbx", config.canary_prefix));
            if let Some(trap) = deploy_mock_file(
                &bait1,
                CanaryTier::OuterRansomware,
                b"KDBX-V4-SYSREVAMP-CANARY-TOKEN-78a2f-DO-NOT-MODIFY",
            ) {
                results.push(trap);
            }

            // Bait 2: Mock Confidential Spreadsheet
            let bait2 = dir.join(format!("{}_confidential_payroll_2026.xlsx", config.canary_prefix));
            if let Some(trap) = deploy_mock_file(
                &bait2,
                CanaryTier::OuterRansomware,
                b"PK\x03\x04[SYSREVAMP-CANARY-PAYROLL-DATA-HASH-9981240192]",
            ) {
                results.push(trap);
            }
        }
        results
    };

    // 1. Deploy Outer Ransomware Tripwires in primary target user folders
    for dir in &config.target_directories {
        let traps = deploy_baits_to_dir(dir);
        deployed.extend(traps);
    }

    // 2. Deploy Credential Vault Trap in LocalAppData
    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        let vault_dir = PathBuf::from(local_app_data).join("SystemRevamp").join("Decoys");
        let _ = fs::create_dir_all(&vault_dir);

        let bait_env = vault_dir.join(".env.production.secrets");
        let env_content = b"AWS_ACCESS_KEY_ID=AKIA_SYSREVAMP_CANARY_TOKEN_FAKE\nAWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY\nDB_PASS=SysRevamp_Tripwire_Token_2026";
        if let Some(trap) = deploy_mock_file(&bait_env, CanaryTier::CredentialVault, env_content) {
            deployed.push(trap);
        }
    }

    // 3. Fallback Sector Traversal: If deployed count is insufficient (< 3), try fallback directories
    if deployed.len() < 3 {
        eprintln!("[!] Notice: Primary decoy sectors partially restricted. Deploying to secondary fallback sectors...");
        for fallback_dir in &config.fallback_directories {
            let traps = deploy_baits_to_dir(fallback_dir);
            deployed.extend(traps);
        }
    }

    // 4. Emergency Fallback: If still completely empty, deploy in TEMP
    if deployed.is_empty() {
        eprintln!("[!] Emergency: All standard decoy directories restricted. Activating TEMP fallback perimeter...");
        let temp_dir = std::env::temp_dir().join("SystemRevampDecoys");
        let _ = fs::create_dir_all(&temp_dir);

        let fallback_bait = temp_dir.join(format!("{}_emergency_vault.kdbx", config.canary_prefix));
        if let Some(trap) = deploy_mock_file(
            &fallback_bait,
            CanaryTier::OuterRansomware,
            b"EMERGENCY-FALLBACK-CANARY-TOKEN-991203",
        ) {
            deployed.push(trap);
        }
    }

    // Save manifest with atomic temporary file swap to eliminate race corruption
    save_manifest(&deployed);
    deployed
}

pub fn get_manifest_path() -> PathBuf {
    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        PathBuf::from(local_app_data).join("SystemRevamp").join("canary_manifest.json")
    } else {
        PathBuf::from("canary_manifest.json")
    }
}

pub fn save_manifest(traps: &[CanaryTrap]) {
    let manifest_path = get_manifest_path();
    if let Some(parent) = manifest_path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    if let Ok(serialized) = serde_json::to_string_pretty(traps) {
        let tmp_path = manifest_path.with_extension("tmp");
        if let Ok(mut file) = File::create(&tmp_path) {
            if file.write_all(serialized.as_bytes()).is_ok() && file.flush().is_ok() {
                let _ = fs::rename(tmp_path, manifest_path);
            }
        }
    }
}

pub fn load_manifest() -> Option<Vec<CanaryTrap>> {
    let manifest_path = get_manifest_path();
    if manifest_path.exists() {
        match fs::read_to_string(&manifest_path) {
            Ok(content) => match serde_json::from_str(&content) {
                Ok(traps) => Some(traps),
                Err(e) => {
                    eprintln!("[!] Warning: Corrupted canary manifest at {:?}: {:?}", manifest_path, e);
                    None
                }
            },
            Err(e) => {
                eprintln!("[!] Warning: Could not read canary manifest at {:?}: {:?}", manifest_path, e);
                None
            }
        }
    } else {
        None
    }
}
