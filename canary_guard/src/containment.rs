use crate::config::CanaryConfig;
use windows::core::s;
use windows::Win32::Foundation::{CloseHandle, GetLastError, HANDLE};
use windows::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};
use windows::Win32::System::Threading::{
    OpenProcess, TerminateProcess, PROCESS_SUSPEND_RESUME, PROCESS_TERMINATE,
};

type NtSuspendProcessFn = unsafe extern "system" fn(HANDLE) -> i32;

/// Validates whether a PID is safe to contain (not self, not kernel, not critical system process)
pub fn is_safe_to_contain(pid: u32, _config: &CanaryConfig) -> Result<(), String> {
    if pid <= 4 {
        return Err(format!("Guardrail blocked: PID {} is a core Windows system process (Idle/System)", pid));
    }

    let my_pid = std::process::id();
    if pid == my_pid {
        return Err("Guardrail blocked: Cannot contain self (Canary Guard Daemon)".to_string());
    }

    Ok(())
}

pub fn execute_containment(
    pid: u32,
    action: &str,
    config: &CanaryConfig,
) -> Result<String, String> {
    // 1. Run safety guardrails
    is_safe_to_contain(pid, config)?;

    unsafe {
        let access_rights = if action == "terminate" {
            PROCESS_TERMINATE
        } else {
            PROCESS_SUSPEND_RESUME
        };

        let handle: HANDLE = match OpenProcess(access_rights, false, pid) {
            Ok(h) => h,
            Err(e) => {
                let err_code = GetLastError();
                let detail = if err_code.0 == 5 {
                    "Access Denied (Target process is protected or elevated; run Canary Guard as Administrator)"
                } else if err_code.0 == 87 {
                    "Invalid Parameter (Target process likely already terminated)"
                } else {
                    "OpenProcess system error"
                };
                return Err(format!("Failed to OpenProcess for PID {} (Code {:#x}): {} ({:?})", pid, err_code.0, detail, e));
            }
        };

        let result = match action {
            "terminate" => {
                match TerminateProcess(handle, 1) {
                    Ok(_) => Ok(format!("Successfully Terminated Rogue Process (PID: {})", pid)),
                    Err(e) => Err(format!("TerminateProcess failed for PID {}: {:?}", pid, e)),
                }
            }
            "suspend" | _ => {
                // Dynamically resolve NtSuspendProcess from ntdll.dll
                if let Ok(ntdll) = GetModuleHandleA(s!("ntdll.dll")) {
                    if let Some(proc_addr) = GetProcAddress(ntdll, s!("NtSuspendProcess")) {
                        let nt_suspend: NtSuspendProcessFn = std::mem::transmute(proc_addr);
                        let status = nt_suspend(handle);
                        if status >= 0 {
                            Ok(format!("Successfully Suspended Rogue Process (PID: {})", pid))
                        } else {
                            Err(format!("NtSuspendProcess returned NTSTATUS error code: {:#x}", status))
                        }
                    } else {
                        Err("Failed to resolve NtSuspendProcess function pointer in ntdll.dll".to_string())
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
