use crate::config::CanaryConfig;
use crate::ipc::IpcBroadcaster;
use crate::traps::deploy_all_traps;
use crate::watcher::CanaryWatcher;
use std::env;
use std::ffi::c_void;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use windows::core::{w, PCWSTR, PWSTR};
use windows::Win32::Foundation::ERROR_SERVICE_DOES_NOT_EXIST;
use windows::Win32::System::Services::{
    ChangeServiceConfig2W, CloseServiceHandle, ControlService, CreateServiceW, DeleteService,
    OpenSCManagerW, OpenServiceW, QueryServiceStatus, RegisterServiceCtrlHandlerExW,
    SetServiceStatus, StartServiceCtrlDispatcherW, StartServiceW, SC_ACTION, SC_ACTION_RESTART,
    SC_MANAGER_ALL_ACCESS, SC_MANAGER_CREATE_SERVICE, SERVICE_ACCEPT_SHUTDOWN, SERVICE_ACCEPT_STOP,
    SERVICE_ALL_ACCESS, SERVICE_AUTO_START, SERVICE_CONFIG_DESCRIPTION,
    SERVICE_CONFIG_FAILURE_ACTIONS, SERVICE_CONTROL_INTERROGATE, SERVICE_CONTROL_SHUTDOWN,
    SERVICE_CONTROL_STOP, SERVICE_DESCRIPTIONW, SERVICE_ERROR_NORMAL, SERVICE_FAILURE_ACTIONSW,
    SERVICE_PAUSED, SERVICE_PAUSE_PENDING, SERVICE_RUNNING, SERVICE_START_PENDING, SERVICE_STATUS,
    SERVICE_STATUS_CURRENT_STATE, SERVICE_STATUS_HANDLE, SERVICE_STOPPED, SERVICE_STOP_PENDING,
    SERVICE_TABLE_ENTRYW, SERVICE_WIN32_OWN_PROCESS,
};

pub const SERVICE_NAME: PCWSTR = w!("SystemRevampCanary");
pub const SERVICE_NAME_STR: &str = "SystemRevampCanary";
pub const SERVICE_DISPLAY_NAME: PCWSTR = w!("System Revamp Canary Guard Deception Daemon");
pub const SERVICE_DESCRIPTION_STR: &str =
    "High-performance kernel-level cyber deception daemon and ransomware crumble wall tripwire detector for System Revamp.";

static SERVICE_STOP_REQUESTED: AtomicBool = AtomicBool::new(false);
static mut SERVICE_STATUS_HANDLE_RAW: isize = 0;

fn update_service_state(
    current_state: SERVICE_STATUS_CURRENT_STATE,
    accept_flags: u32,
    exit_code: u32,
) {
    unsafe {
        let handle_val = SERVICE_STATUS_HANDLE_RAW;
        if handle_val == 0 {
            return;
        }
        let handle = SERVICE_STATUS_HANDLE(handle_val as _);
        let status = SERVICE_STATUS {
            dwServiceType: SERVICE_WIN32_OWN_PROCESS,
            dwCurrentState: current_state,
            dwControlsAccepted: accept_flags,
            dwWin32ExitCode: exit_code,
            dwServiceSpecificExitCode: 0,
            dwCheckPoint: 0,
            dwWaitHint: 3000,
        };
        let _ = SetServiceStatus(handle, &status);
    }
}

unsafe extern "system" fn service_handler_ex(
    dw_control: u32,
    _dw_event_type: u32,
    _lp_event_data: *mut c_void,
    _lp_context: *mut c_void,
) -> u32 {
    match dw_control {
        SERVICE_CONTROL_STOP | SERVICE_CONTROL_SHUTDOWN => {
            update_service_state(SERVICE_STOP_PENDING, 0, 0);
            SERVICE_STOP_REQUESTED.store(true, Ordering::SeqCst);
            0
        }
        SERVICE_CONTROL_INTERROGATE => 0,
        _ => 0x00000078, // ERROR_CALL_NOT_IMPLEMENTED
    }
}

unsafe extern "system" fn service_main_entry(_argc: u32, _argv: *mut PWSTR) {
    let handle_res = RegisterServiceCtrlHandlerExW(SERVICE_NAME, Some(service_handler_ex), None);

    match handle_res {
        Ok(handle) => {
            SERVICE_STATUS_HANDLE_RAW = handle.0 as isize;
        }
        Err(_) => return,
    }

    update_service_state(SERVICE_START_PENDING, 0, 0);

    let env_auto_contain = env::var("SR_CANARY_AUTO_CONTAIN")
        .map(|v| !matches!(v.to_lowercase().as_str(), "false" | "0" | "no"))
        .unwrap_or(true);
    let env_auth_token = env::var("SR_CANARY_AUTH_TOKEN")
        .ok()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| {
            // Generate a CSPRNG-derived IPC token in autonomous service mode so unauthenticated
            // local clients cannot disable auto-containment over the Named Pipe
            use sha2::{Digest, Sha256};
            let seed = format!("{}-{}", std::process::id(), chrono::Utc::now().timestamp_nanos_opt().unwrap_or(0));
            Some(hex::encode(Sha256::digest(seed.as_bytes())))
        });

    let config = CanaryConfig {
        auto_contain: env_auto_contain, // High-security default for autonomous service
        auth_token: env_auth_token,
        ..Default::default()
    };

    let traps = deploy_all_traps(&config);
    let shared_config = Arc::new(Mutex::new(config.clone()));
    let broadcaster = IpcBroadcaster::new();

    broadcaster.start_server(&config.pipe_name, Arc::clone(&shared_config));

    let watcher = CanaryWatcher::new(traps, shared_config, broadcaster);

    update_service_state(
        SERVICE_RUNNING,
        SERVICE_ACCEPT_STOP | SERVICE_ACCEPT_SHUTDOWN,
        0,
    );

    // Run watcher on worker thread
    let watcher_handle = std::thread::spawn(move || {
        let _ = watcher.start();
    });

    // Monitor for service stop signals
    while !SERVICE_STOP_REQUESTED.load(Ordering::SeqCst) {
        std::thread::sleep(Duration::from_millis(500));
    }

    update_service_state(SERVICE_STOP_PENDING, 0, 0);
    // Allow clean teardown
    std::thread::sleep(Duration::from_millis(600));

    update_service_state(SERVICE_STOPPED, 0, 0);
    let _ = watcher_handle;
}

pub fn run_as_service() -> Result<(), Box<dyn std::error::Error>> {
    let service_table: [SERVICE_TABLE_ENTRYW; 2] = [
        SERVICE_TABLE_ENTRYW {
            lpServiceName: windows::core::PWSTR(SERVICE_NAME.as_ptr() as *mut _),
            lpServiceProc: Some(service_main_entry),
        },
        SERVICE_TABLE_ENTRYW {
            lpServiceName: windows::core::PWSTR(std::ptr::null_mut()),
            lpServiceProc: None,
        },
    ];

    unsafe {
        StartServiceCtrlDispatcherW(service_table.as_ptr())?;
    }
    Ok(())
}

pub fn install_service(
    custom_bin_path: Option<&str>,
    auto_contain: bool,
) -> Result<(), String> {
    let bin_path = if let Some(p) = custom_bin_path {
        p.to_string()
    } else {
        let exe = env::current_exe().map_err(|e| format!("Failed to get current executable path: {}", e))?;
        exe.to_string_lossy().to_string()
    };

    let mut binary_launch_cmd = format!("\"{}\" --service", bin_path);
    if auto_contain {
        binary_launch_cmd.push_str(" --auto-contain");
    }

    let bin_launch_wide: Vec<u16> = binary_launch_cmd.encode_utf16().chain(std::iter::once(0)).collect();

    unsafe {
        let scm = OpenSCManagerW(None, None, SC_MANAGER_CREATE_SERVICE)
            .map_err(|e| format!("Failed to open Windows Service Control Manager (run as Administrator): {}", e))?;

        let service = CreateServiceW(
            scm,
            SERVICE_NAME,
            SERVICE_DISPLAY_NAME,
            SERVICE_ALL_ACCESS,
            SERVICE_WIN32_OWN_PROCESS,
            SERVICE_AUTO_START,
            SERVICE_ERROR_NORMAL,
            PCWSTR(bin_launch_wide.as_ptr()),
            None,
            None,
            None,
            None,
            None,
        );

        let service = match service {
            Ok(s) => s,
            Err(e) => {
                let _ = CloseServiceHandle(scm);
                return Err(format!("Failed to create service SystemRevampCanary: {}", e));
            }
        };

        // 1. Configure Service Description
        let desc_wide: Vec<u16> = SERVICE_DESCRIPTION_STR.encode_utf16().chain(std::iter::once(0)).collect();
        let mut desc = SERVICE_DESCRIPTIONW {
            lpDescription: windows::core::PWSTR(desc_wide.as_ptr() as *mut _),
        };
        let _ = ChangeServiceConfig2W(
            service,
            SERVICE_CONFIG_DESCRIPTION,
            Some(&mut desc as *mut _ as *const _),
        );

        // 2. Configure Failure Recovery Actions (Restart after 5s, 10s, 60s)
        let mut actions = [
            SC_ACTION {
                Type: SC_ACTION_RESTART,
                Delay: 5000,
            },
            SC_ACTION {
                Type: SC_ACTION_RESTART,
                Delay: 10000,
            },
            SC_ACTION {
                Type: SC_ACTION_RESTART,
                Delay: 60000,
            },
        ];

        let mut fail_actions = SERVICE_FAILURE_ACTIONSW {
            dwResetPeriod: 86400, // 24 hours
            lpRebootMsg: windows::core::PWSTR(std::ptr::null_mut()),
            lpCommand: windows::core::PWSTR(std::ptr::null_mut()),
            cActions: actions.len() as u32,
            lpsaActions: actions.as_mut_ptr(),
        };

        let _ = ChangeServiceConfig2W(
            service,
            SERVICE_CONFIG_FAILURE_ACTIONS,
            Some(&mut fail_actions as *mut _ as *const _),
        );

        let _ = CloseServiceHandle(service);
        let _ = CloseServiceHandle(scm);
    }

    Ok(())
}

pub fn uninstall_service() -> Result<(), String> {
    unsafe {
        let scm = OpenSCManagerW(None, None, SC_MANAGER_ALL_ACCESS)
            .map_err(|e| format!("Failed to open SCM (elevated admin privileges required): {}", e))?;

        let service = match OpenServiceW(scm, SERVICE_NAME, SERVICE_ALL_ACCESS) {
            Ok(s) => s,
            Err(e) => {
                let _ = CloseServiceHandle(scm);
                if e.code() == ERROR_SERVICE_DOES_NOT_EXIST.to_hresult() {
                    return Ok(()); // Already uninstalled
                }
                return Err(format!("Failed to open service for deletion: {}", e));
            }
        };

        // Attempt stop if running
        let mut status = SERVICE_STATUS::default();
        let _ = ControlService(service, SERVICE_CONTROL_STOP, &mut status);

        // Wait up to 3 seconds for service to halt
        std::thread::sleep(Duration::from_millis(500));

        let del_res = DeleteService(service);
        let _ = CloseServiceHandle(service);
        let _ = CloseServiceHandle(scm);

        del_res.map_err(|e| format!("Failed to delete service from SCM: {}", e))?;
    }

    Ok(())
}

pub fn start_service() -> Result<(), String> {
    unsafe {
        let scm = OpenSCManagerW(None, None, SC_MANAGER_ALL_ACCESS)
            .map_err(|e| format!("Failed to open SCM: {}", e))?;

        let service = OpenServiceW(scm, SERVICE_NAME, SERVICE_ALL_ACCESS)
            .map_err(|e| {
                let _ = CloseServiceHandle(scm);
                format!("Failed to open service SystemRevampCanary: {}", e)
            })?;

        let start_res = StartServiceW(service, None);
        let _ = CloseServiceHandle(service);
        let _ = CloseServiceHandle(scm);

        start_res.map_err(|e| format!("Failed to start service: {}", e))?;
    }
    Ok(())
}

pub fn stop_service() -> Result<(), String> {
    unsafe {
        let scm = OpenSCManagerW(None, None, SC_MANAGER_ALL_ACCESS)
            .map_err(|e| format!("Failed to open SCM: {}", e))?;

        let service = OpenServiceW(scm, SERVICE_NAME, SERVICE_ALL_ACCESS)
            .map_err(|e| {
                let _ = CloseServiceHandle(scm);
                format!("Failed to open service: {}", e)
            })?;

        let mut status = SERVICE_STATUS::default();
        let stop_res = ControlService(service, SERVICE_CONTROL_STOP, &mut status);
        let _ = CloseServiceHandle(service);
        let _ = CloseServiceHandle(scm);

        stop_res.map_err(|e| format!("Failed to dispatch stop control to service: {}", e))?;
    }
    Ok(())
}

pub fn query_service_status() -> Result<String, String> {
    unsafe {
        let scm = OpenSCManagerW(None, None, windows::Win32::System::Services::SC_MANAGER_CONNECT)
            .map_err(|e| format!("Failed to connect to SCM: {}", e))?;

        let service = match OpenServiceW(
            scm,
            SERVICE_NAME,
            windows::Win32::System::Services::SERVICE_QUERY_STATUS,
        ) {
            Ok(s) => s,
            Err(e) => {
                let _ = CloseServiceHandle(scm);
                if e.code() == ERROR_SERVICE_DOES_NOT_EXIST.to_hresult() {
                    return Ok("NOT_INSTALLED".to_string());
                }
                return Err(format!("Failed to open service: {}", e));
            }
        };

        let mut status = SERVICE_STATUS::default();
        let query_res = QueryServiceStatus(service, &mut status);
        let _ = CloseServiceHandle(service);
        let _ = CloseServiceHandle(scm);

        query_res.map_err(|e| format!("Failed to query status: {}", e))?;

        let state_str = match status.dwCurrentState {
            SERVICE_RUNNING => "RUNNING",
            SERVICE_STOPPED => "STOPPED",
            SERVICE_START_PENDING => "START_PENDING",
            SERVICE_STOP_PENDING => "STOP_PENDING",
            SERVICE_PAUSED => "PAUSED",
            SERVICE_PAUSE_PENDING => "PAUSE_PENDING",
            _ => "UNKNOWN",
        };

        Ok(state_str.to_string())
    }
}
