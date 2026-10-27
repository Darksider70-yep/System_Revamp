use canary_guard::config::CanaryConfig;
use canary_guard::containment::is_safe_to_contain;
use canary_guard::forensics::calculate_shannon_entropy;
use canary_guard::ipc::{append_to_fallback_log, get_fallback_log_path};
use canary_guard::traps::{calculate_sha256, deploy_mock_file, CanaryTier};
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
    let res_0 = is_safe_to_contain(0, &config);
    assert!(res_0.is_err());
    assert!(res_0.unwrap_err().contains("core Windows system process"));

    // Guardrail: PID 4 (System process)
    let res_4 = is_safe_to_contain(4, &config);
    assert!(res_4.is_err());
    assert!(res_4.unwrap_err().contains("core Windows system process"));

    // Guardrail: Current process PID (Self protection)
    let my_pid = std::process::id();
    let res_self = is_safe_to_contain(my_pid, &config);
    assert!(res_self.is_err());
    assert!(res_self.unwrap_err().contains("Cannot contain self"));

    // Safe random high PID should pass validation
    let res_safe = is_safe_to_contain(999999, &config);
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
