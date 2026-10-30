use canary_guard::config::CanaryConfig;
use canary_guard::containment::is_safe_to_contain;
use canary_guard::forensics::calculate_shannon_entropy;
use canary_guard::ipc::{append_to_fallback_log, get_fallback_log_path, InboundCommand};
use canary_guard::traps::{calculate_sha256, deploy_mock_file, load_manifest, save_manifest, CanaryTier, CanaryTrap};
use std::fs;
use std::io::Write;

#[test]
fn test_shannon_entropy_empty() {
    let entropy = calculate_shannon_entropy(&[]);
    assert_eq!(entropy, 0.0);
}

#[test]
fn test_shannon_entropy_uniform_data() {
    // Repetitive identical bytes have 0.0 entropy
    let data = vec![0x41u8; 4096];
    let entropy = calculate_shannon_entropy(&data);
    assert_eq!(entropy, 0.0);
}

#[test]
fn test_shannon_entropy_high_entropy_encryption_simulation() {
    // Uniformly distributed byte values simulate encrypted ransomware content
    let mut data = Vec::with_capacity(256 * 16);
    for _ in 0..16 {
        for b in 0..=255u8 {
            data.push(b);
        }
    }
    let entropy = calculate_shannon_entropy(&data);
    // Ideal max entropy is 8.0 for 256 evenly distributed values
    assert!(entropy > 7.95, "Expected entropy close to 8.0, got {}", entropy);
}

#[test]
fn test_sha256_calculation() {
    let temp_dir = std::env::temp_dir().join("sysrevamp_test_canary_hash");
    let _ = fs::create_dir_all(&temp_dir);
    let test_file = temp_dir.join("test_file.txt");

    let mut f = fs::File::create(&test_file).expect("Failed to create test file");
    f.write_all(b"Hello System Revamp Canary Guard!")
        .expect("Failed to write test bytes");

    let hash = calculate_sha256(&test_file).expect("Failed to compute SHA256");
    assert_eq!(hash.len(), 64);

    let _ = fs::remove_file(test_file);
}

#[test]
fn test_containment_guardrails() {
    let config = CanaryConfig::default();

    // Guardrail: PID 0 (Idle process)
    let res_0 = is_safe_to_contain(0, None, &config);
    assert!(res_0.is_err());
    assert!(res_0.unwrap_err().contains("core Windows system process"));

    // Guardrail: PID 4 (System process)
    let res_4 = is_safe_to_contain(4, None, &config);
    assert!(res_4.is_err());
    assert!(res_4.unwrap_err().contains("core Windows system process"));

    // Guardrail: Current process PID (Self protection)
    let my_pid = std::process::id();
    let res_self = is_safe_to_contain(my_pid, None, &config);
    assert!(res_self.is_err());
    assert!(res_self.unwrap_err().contains("Cannot contain self"));

    // Guardrail: Whitelisted Windows critical process name
    let res_whitelist = is_safe_to_contain(9999, Some("csrss.exe"), &config);
    assert!(res_whitelist.is_err());
    assert!(res_whitelist.unwrap_err().contains("protected system whitelist"));

    // Guardrail: Whitelisted dwm.exe (Desktop Window Manager)
    let res_dwm = is_safe_to_contain(9998, Some("dwm.exe"), &config);
    assert!(res_dwm.is_err());

    // Safe rogue process should pass validation cleanly
    let res_safe = is_safe_to_contain(999999, Some("suspicious_dropper.exe"), &config);
    assert!(res_safe.is_ok());
}

#[test]
fn test_config_defaults_and_fallbacks() {
    let config = CanaryConfig::default();
    assert_eq!(config.pipe_name, r"\\.\pipe\SystemRevampCanary");
    assert_eq!(config.auto_contain, false);
    assert_eq!(config.containment_action, "suspend");
    assert!(config.entropy_threshold >= 7.0 && config.entropy_threshold <= 8.0);
    assert!(config.critical_system_processes.contains(&"csrss.exe".to_string()));
    assert!(config.critical_system_processes.contains(&"explorer.exe".to_string()));
    assert!(!config.fallback_directories.is_empty(), "Fallback directories must be populated");
}

#[test]
fn test_fallback_event_logging() {
    let test_json = r#"{"type":"TEST_EVENT","timestamp":"2026-10-28T00:00:00Z"}"#;
    append_to_fallback_log(test_json);

    let log_path = get_fallback_log_path();
    assert!(log_path.exists(), "Fallback event log must exist on disk");

    let contents = fs::read_to_string(&log_path).expect("Failed to read fallback log");
    assert!(contents.contains("TEST_EVENT"));
}

#[test]
fn test_deploy_mock_file_creation() {
    let temp_dir = std::env::temp_dir().join("sysrevamp_test_mock_trap");
    let _ = fs::create_dir_all(&temp_dir);
    let bait_path = temp_dir.join("_00_test_vault.kdbx");

    let trap = deploy_mock_file(
        &bait_path,
        CanaryTier::OuterRansomware,
        b"TEST_CANARY_TOKEN_MOCK_PAYLOAD",
    );

    assert!(trap.is_some(), "Trap should successfully deploy");
    let trap = trap.unwrap();
    assert_eq!(trap.filename, "_00_test_vault.kdbx");
    assert_eq!(trap.tier, CanaryTier::OuterRansomware);
    assert_eq!(trap.expected_sha256.len(), 64);
    assert!(bait_path.exists());

    let _ = fs::remove_file(bait_path);
}

#[test]
fn test_atomic_manifest_roundtrip() {
    let temp_trap = CanaryTrap {
        id: "canary-test-99".to_string(),
        filename: "test.kdbx".to_string(),
        path: std::path::PathBuf::from("C:\\test.kdbx"),
        tier: CanaryTier::OuterRansomware,
        expected_sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855".to_string(),
        original_size: 100,
        created_at: "2026-10-28T00:00:00Z".to_string(),
    };

    save_manifest(&[temp_trap.clone()]);
    let loaded = load_manifest();
    assert!(loaded.is_some(), "Manifest should load successfully");
    let traps = loaded.unwrap();
    assert!(!traps.is_empty(), "Traps should not be empty");
}

#[test]
fn test_inbound_command_parsing() {
    let cmd_json = r#"{"command":"toggle_auto_contain","value":true,"auth_token":"secret123"}"#;
    let parsed: Result<InboundCommand, _> = serde_json::from_str(cmd_json);
    assert!(parsed.is_ok());
    let cmd = parsed.unwrap();
    assert_eq!(cmd.command, "toggle_auto_contain");
    assert_eq!(cmd.value, Some(true));
    assert_eq!(cmd.auth_token, Some("secret123".to_string()));
}

#[test]
fn test_service_constants_and_query() {
    use canary_guard::service::{query_service_status, SERVICE_DESCRIPTION_STR, SERVICE_NAME_STR};

    assert_eq!(SERVICE_NAME_STR, "SystemRevampCanary");
    assert!(SERVICE_DESCRIPTION_STR.contains("ransomware crumble wall"));

    // Query should return a valid state string without panicking
    let status_res = query_service_status();
    assert!(status_res.is_ok(), "query_service_status must return Ok");
    let status = status_res.unwrap();
    let valid_states = ["RUNNING", "STOPPED", "START_PENDING", "STOP_PENDING", "NOT_INSTALLED", "PAUSED", "UNKNOWN"];
    assert!(valid_states.contains(&status.as_str()), "Status {} must be one of the known valid states", status);
}

#[test]
fn test_restart_manager_handle_query() {
    use canary_guard::forensics::find_culprit_via_restart_manager;

    let temp_dir = std::env::temp_dir().join("sysrevamp_test_rstrtmgr");
    let _ = fs::create_dir_all(&temp_dir);
    let test_file = temp_dir.join("idle_canary.docx");

    let mut f = fs::File::create(&test_file).expect("Failed to create test canary");
    f.write_all(b"Canary tripwire test data").expect("Write failed");
    drop(f);

    let config = CanaryConfig::default();
    let result = find_culprit_via_restart_manager(&test_file, &config);
    // Closed file with no active locking process should return None cleanly without error
    assert!(result.is_none());

    let _ = fs::remove_file(test_file);
}
