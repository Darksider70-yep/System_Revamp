use crate::config::CanaryConfig;
use windows::core::s;
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::System::LibraryLoader::{GetModuleHandleA, GetProcAddress};
use windows::Win32::System::Threading::{
    OpenProcess, TerminateProcess, PROCESS_SUSPEND_RESUME, PROCESS_TERMINATE,
};

type NtSuspendProcessFn = unsafe extern "system" fn(HANDLE) -> i32;

pub fn execute_containment(
    pid: u32,
    action: &str,
    _config: &CanaryConfig,
) -> Result<String, String> {
    if pid <= 4 {
        return Err("Cannot target system core PIDs (0 or 4)".to_string());
    }

    unsafe {
        let access_rights = if action == "terminate" {
            PROCESS_TERMINATE
        } else {
            PROCESS_SUSPEND_RESUME
        };

        let handle: HANDLE = match OpenProcess(access_rights, false, pid) {
            Ok(h) => h,
            Err(e) => return Err(format!("Failed to OpenProcess for PID {}: {:?}", pid, e)),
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
                            Err(format!("NtSuspendProcess returned error status: {:#x}", status))
                        }
                    } else {
                        Err("Failed to resolve NtSuspendProcess address in ntdll.dll".to_string())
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
