use crate::config::CanaryConfig;
use std::path::Path;
use windows::core::{s, PWSTR};
use windows::Win32::Foundation::{CloseHandle, GetLastError, HANDLE};
use windows::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};
use windows::Win32::System::Threading::{
    OpenProcess, QueryFullProcessImageNameW, TerminateProcess,
    PROCESS_NAME_FORMAT, PROCESS_QUERY_LIMITED_INFORMATION,
    PROCESS_SUSPEND_RESUME, PROCESS_TERMINATE,
};

type NtSuspendProcessFn = unsafe extern "system" fn(HANDLE) -> i32;

/// Validates whether a PID and process name are safe to contain (not self, not kernel, not system whitelist)
pub fn is_safe_to_contain(
    pid: u32,
    process_name: Option<&str>,
    config: &CanaryConfig,
) -> Result<(), String> {
    if pid <= 4 {
        return Err(format!(
            "Guardrail blocked: PID {} is a core Windows system process (Idle/System)",
            pid
        ));
    }

    let my_pid = std::process::id();
    if pid == my_pid {
        return Err("Guardrail blocked: Cannot contain self (Canary Guard Daemon)".to_string());
    }

    if let Some(name) = process_name {
        let clean_name = name.to_lowercase();
        for whitelist in &config.critical_system_processes {
            if clean_name == whitelist.to_lowercase() {
                return Err(format!(
                    "Guardrail blocked: Process '{}' (PID {}) is on the protected system whitelist",
                    name, pid
                ));
            }
        }
    }

    Ok(())
}

fn format_ntstatus_error(status: i32) -> String {
    let unsigned_status = status as u32;
    let desc = match unsigned_status {
        0xC0000022 => "STATUS_ACCESS_DENIED (Insufficient integrity/privilege level)",
        0xC000000B => "STATUS_INVALID_CID (Target process has already terminated)",
        0xC000010A => "STATUS_PROCESS_IS_TERMINATING (Process is already exiting)",
        0xC0000008 => "STATUS_INVALID_HANDLE (Handle was closed or invalid)",
        0xC0000005 => "STATUS_ACCESS_VIOLATION (Memory access violation)",
        _ => "NTSTATUS General Failure",
    };
    format!("{:#x} - {}", unsigned_status, desc)
}

pub fn execute_containment(
    pid: u32,
    expected_process_name: Option<&str>,
    action: &str,
    config: &CanaryConfig,
) -> Result<String, String> {
    // 1. Initial safety guardrails
    is_safe_to_contain(pid, expected_process_name, config)?;

    unsafe {
        let access_rights = if action == "terminate" {
            PROCESS_TERMINATE | PROCESS_QUERY_LIMITED_INFORMATION
        } else {
            PROCESS_SUSPEND_RESUME | PROCESS_QUERY_LIMITED_INFORMATION
        };

        let handle: HANDLE = match OpenProcess(access_rights, false, pid) {
            Ok(h) => h,
            Err(e) => {
                let err_code = GetLastError();
                let detail = if err_code.0 == 5 {
                    "Access Denied (Target process has higher integrity/privileges; elevation required)"
                } else if err_code.0 == 87 {
                    "Invalid Parameter (Target process likely already terminated)"
                } else {
                    "OpenProcess system error"
                };
                return Err(format!(
                    "Failed to OpenProcess for PID {} (Code {:#x}): {} ({:?})",
                    pid, err_code.0, detail, e
                ));
            }
        };

        // 2. Anti-TOCTOU Verification: Verify process image name has not changed (PID recycling defense)
        if let Some(expected_name) = expected_process_name {
            let mut path_buf = [0u16; 1024];
            let mut len = path_buf.len() as u32;
            let query_res = QueryFullProcessImageNameW(
                handle,
                PROCESS_NAME_FORMAT(0),
                PWSTR(path_buf.as_mut_ptr()),
                &mut len,
            );

            if query_res.is_ok() && len > 0 {
                let full_path = String::from_utf16_lossy(&path_buf[..len as usize]);
                let actual_filename = Path::new(&full_path)
                    .file_name()
                    .map(|f| f.to_string_lossy().to_string())
                    .unwrap_or_default();

                if !actual_filename.is_empty()
                    && !actual_filename.eq_ignore_ascii_case(expected_name)
                {
                    let _ = CloseHandle(handle);
                    return Err(format!(
                        "TOCTOU Abort: PID {} was recycled! Expected '{}', found '{}'. Refusing containment.",
                        pid, expected_name, actual_filename
                    ));
                }

                // Verify resolved image name is not in whitelist
                if let Err(guardrail_err) = is_safe_to_contain(pid, Some(&actual_filename), config) {
                    let _ = CloseHandle(handle);
                    return Err(guardrail_err);
                }
            }
        }

        // 3. Execute containment action
        let result = match action {
            "terminate" => match TerminateProcess(handle, 1) {
                Ok(_) => Ok(format!(
                    "Successfully Terminated Rogue Process (PID: {})",
                    pid
                )),
                Err(e) => Err(format!(
                    "TerminateProcess failed for PID {}: {:?}",
                    pid, e
                )),
            },
            "suspend" | _ => {
                if let Ok(ntdll) = GetModuleHandleA(s!("ntdll.dll")) {
                    if let Some(proc_addr) = GetProcAddress(ntdll, s!("NtSuspendProcess")) {
                        let nt_suspend: NtSuspendProcessFn = std::mem::transmute(proc_addr);
                        let status = nt_suspend(handle);
                        if status >= 0 {
                            Ok(format!(
                                "Successfully Suspended Rogue Process (PID: {})",
                                pid
                            ))
                        } else {
                            Err(format!(
                                "NtSuspendProcess failed for PID {}: {}",
                                pid,
                                format_ntstatus_error(status)
                            ))
                        }
                    } else {
                        Err("Failed to resolve NtSuspendProcess in ntdll.dll".to_string())
                    }
                } else {
                    Err("Failed to get module handle for ntdll.dll".to_string())
                }
            }
        };

        let _ = CloseHandle(handle);
        result
    }
}

