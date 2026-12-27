use crate::config::CanaryConfig;
use crate::forensics::CanaryIncident;
use serde::{Deserialize, Serialize};
use std::ffi::OsStr;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::os::windows::ffi::OsStrExt;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;
use windows::core::PCWSTR;
use windows::Win32::Foundation::{CloseHandle, GetLastError, HANDLE, INVALID_HANDLE_VALUE};
use windows::Win32::Storage::FileSystem::{ReadFile, WriteFile, PIPE_ACCESS_DUPLEX};
use windows::Win32::System::Pipes::{
    ConnectNamedPipe, CreateNamedPipeW, DisconnectNamedPipe,
    PIPE_READMODE_BYTE, PIPE_REJECT_REMOTE_CLIENTS, PIPE_TYPE_BYTE,
    PIPE_UNLIMITED_INSTANCES, PIPE_WAIT,
};

#[derive(Copy, Clone, Debug, PartialEq, Eq)]
pub struct SendHandle(pub isize);
unsafe impl Send for SendHandle {}
unsafe impl Sync for SendHandle {}

impl SendHandle {
    pub fn from_handle(h: HANDLE) -> Self {
        Self(h.0 as isize)
    }

    pub fn to_handle(self) -> HANDLE {
        HANDLE(self.0 as *mut _)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "type", content = "payload")]
pub enum IpcMessage {
    Heartbeat {
        status: String,
        active_traps: usize,
        auto_contain_enabled: bool,
    },
    CanaryBreached {
        incident: Box<CanaryIncident>,
    },
    ContainmentExecuted {
        pid: u32,
        result: String,
    },
    StatusResponse {
        traps: Vec<String>,
        auto_contain: bool,
    },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct InboundCommand {
    pub command: String,
    pub value: Option<bool>,
    pub pid: Option<u32>,
    pub auth_token: Option<String>,
}

pub fn get_fallback_log_path() -> PathBuf {
    if let Some(local_app_data) = std::env::var_os("LOCALAPPDATA") {
        PathBuf::from(local_app_data)
            .join("SystemRevamp")
            .join("canary_events.jsonl")
    } else {
        std::env::temp_dir().join("canary_events.jsonl")
    }
}

pub fn append_to_fallback_log(json_line: &str) {
    let log_path = get_fallback_log_path();
    if let Some(parent) = log_path.parent() {
        let _ = fs::create_dir_all(parent);
    }

    // Rotate log if it exceeds 5MB to avoid disk bloat
    if let Ok(metadata) = fs::metadata(&log_path) {
        if metadata.len() > 5 * 1024 * 1024 {
            let backup = log_path.with_extension("jsonl.old");
            let _ = fs::rename(&log_path, backup);
        }
    }

    if let Ok(mut file) = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
    {
        let _ = writeln!(file, "{}", json_line);
    }
}

#[derive(Clone)]
pub struct IpcBroadcaster {
    clients: Arc<Mutex<Vec<SendHandle>>>,
}

unsafe impl Send for IpcBroadcaster {}
unsafe impl Sync for IpcBroadcaster {}

impl IpcBroadcaster {
    pub fn new() -> Self {
        Self {
            clients: Arc::new(Mutex::new(Vec::new())),
        }
    }

    pub fn broadcast(&self, msg: &IpcMessage) {
        if let Ok(mut json_str) = serde_json::to_string(msg) {
            // Write to persistent fallback buffer first so events are never lost
            append_to_fallback_log(&json_str);

            json_str.push('\n');
            let bytes = json_str.as_bytes();

            let mut clients = self.clients.lock().unwrap_or_else(|e| e.into_inner());
            clients.retain(|&handle| unsafe {
                let mut bytes_written = 0u32;
                let raw = handle.to_handle();
                let success = WriteFile(
                    raw,
                    Some(bytes),
                    Some(&mut bytes_written),
                    None,
                );
                if success.is_err() {
                    let _ = DisconnectNamedPipe(raw);
                    let _ = CloseHandle(raw);
                    false
                } else {
                    true
                }
            });
        }
    }

    pub fn start_server(
        &self,
        pipe_name: &str,
        config: Arc<Mutex<CanaryConfig>>,
    ) {
        let pipe_wide: Vec<u16> = OsStr::new(pipe_name)
            .encode_wide()
            .chain(std::iter::once(0))
            .collect();
        let clients_ref = Arc::clone(&self.clients);

        thread::spawn(move || {
            loop {
                unsafe {
                    // Security: PIPE_REJECT_REMOTE_CLIENTS prevents remote network access across SMB/RPC
                    // Restrict pipe DACL to LocalSystem (SY) and Builtin Administrators (BA) via SDDL
                    let pipe_mode = PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS;

                    let mut sd_ptr: *mut std::ffi::c_void = std::ptr::null_mut();
                    let mut sa_storage = windows::Win32::Security::SECURITY_ATTRIBUTES {
                        nLength: std::mem::size_of::<windows::Win32::Security::SECURITY_ATTRIBUTES>() as u32,
                        lpSecurityDescriptor: std::ptr::null_mut(),
                        bInheritHandle: false.into(),
                    };
                    let mut use_sa = false;

                    type ConvertSddlFn = unsafe extern "system" fn(
                        *const u16,
                        u32,
                        *mut *mut std::ffi::c_void,
                        *mut u32,
                    ) -> i32;

                    if let Ok(advapi) = windows::Win32::System::LibraryLoader::LoadLibraryA(windows::core::s!("advapi32.dll")) {
                        if let Some(p_fn) = windows::Win32::System::LibraryLoader::GetProcAddress(
                            advapi,
                            windows::core::s!("ConvertStringSecurityDescriptorToSecurityDescriptorW"),
                        ) {
                            let convert_sddl: ConvertSddlFn = std::mem::transmute(p_fn);
                            let sddl: Vec<u16> = OsStr::new("D:(A;;GA;;;SY)(A;;GA;;;BA)")
                                .encode_wide()
                                .chain(std::iter::once(0))
                                .collect();
                            if convert_sddl(sddl.as_ptr(), 1, &mut sd_ptr, std::ptr::null_mut()) != 0 {
                                sa_storage.lpSecurityDescriptor = sd_ptr;
                                use_sa = true;
                            }
                        }
                    }

                    let sa_opt = if use_sa { Some(&sa_storage as *const _) } else { None };
                    let pipe_handle = CreateNamedPipeW(
                        PCWSTR(pipe_wide.as_ptr()),
                        PIPE_ACCESS_DUPLEX,
                        pipe_mode,
                        PIPE_UNLIMITED_INSTANCES,
                        4096,
                        4096,
                        0,
                        sa_opt,
                    );

                    if !sd_ptr.is_null() {
                        let _ = windows::Win32::Foundation::LocalFree(
                            windows::Win32::Foundation::HLOCAL(sd_ptr),
                        );
                    }

                    if pipe_handle == INVALID_HANDLE_VALUE {
                        let err = GetLastError();
                        eprintln!(
                            "[!] Failed to create Named Pipe (Error code: {:#x}). Backing off...",
                            err.0
                        );
                        thread::sleep(Duration::from_millis(1000));
                        continue;
                    }

                    // Wait for local client to connect (treat ERROR_PIPE_CONNECTED as already connected)
                    let connected = ConnectNamedPipe(pipe_handle, None);
                    let is_connected = match connected {
                        Ok(_) => true,
                        Err(e) => e.code() == windows::Win32::Foundation::ERROR_PIPE_CONNECTED.to_hresult(),
                    };
                    if is_connected {
                        let send_handle = SendHandle::from_handle(pipe_handle);
                        {
                            let mut clients = clients_ref.lock().unwrap_or_else(|e| e.into_inner());
                            clients.push(send_handle);
                        }

                        // Spawn client reader loop with strict size & token validation
                        let cfg = Arc::clone(&config);
                        thread::spawn(move || {
                            let raw_handle = send_handle.to_handle();
                            let mut buffer = [0u8; 4096];
                            let mut bytes_read = 0u32;

                            while ReadFile(
                                raw_handle,
                                Some(&mut buffer),
                                Some(&mut bytes_read),
                                None,
                            ).is_ok() && bytes_read > 0 {
                                if let Ok(cmd_str) = std::str::from_utf8(&buffer[..bytes_read as usize]) {
                                    if let Ok(cmd) = serde_json::from_str::<InboundCommand>(cmd_str.trim()) {
                                        let current_cfg = cfg.lock().unwrap_or_else(|e| e.into_inner()).clone();

                                        // Security Token Validation if configured
                                        if let Some(ref required_token) = current_cfg.auth_token {
                                            if cmd.auth_token.as_ref() != Some(required_token) {
                                                eprintln!("[!] Security Alert: Unauthorized IPC command rejected (invalid auth token)");
                                                continue;
                                            }
                                        }

                                        if cmd.command == "toggle_auto_contain" {
                                            if let Some(val) = cmd.value {
                                                if let Ok(mut c) = cfg.lock() {
                                                    c.auto_contain = val;
                                                    println!("[*] Auto-containment toggled via IPC: {}", val);
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                            let _ = DisconnectNamedPipe(raw_handle);
                            let _ = CloseHandle(raw_handle);
                        });
                    } else {
                        let _ = CloseHandle(pipe_handle);
                    }
                }
            }
        });
    }
}

impl Default for IpcBroadcaster {
    fn default() -> Self {
        Self::new()
    }
}
