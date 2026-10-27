use crate::config::CanaryConfig;
use crate::containment::execute_containment;
use crate::forensics::build_incident;
use crate::ipc::{IpcBroadcaster, IpcMessage};
use crate::traps::CanaryTrap;
use notify::{Config, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::mpsc::channel;
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};

pub struct CanaryWatcher {
    traps: Arc<Vec<CanaryTrap>>,
    config: Arc<Mutex<CanaryConfig>>,
    broadcaster: IpcBroadcaster,
}

impl CanaryWatcher {
    pub fn new(
        traps: Vec<CanaryTrap>,
        config: Arc<Mutex<CanaryConfig>>,
        broadcaster: IpcBroadcaster,
    ) -> Self {
        Self {
            traps: Arc::new(traps),
            config,
            broadcaster,
        }
    }

    pub fn start(&self) -> Result<(), Box<dyn std::error::Error>> {
        let (tx, rx) = channel();
        let mut watcher = RecommendedWatcher::new(tx, Config::default())?;

        // Collect unique parent directories of all traps
        let mut watched_dirs = HashSet::new();
        for trap in self.traps.iter() {
            if let Some(parent) = trap.path.parent() {
                watched_dirs.insert(parent.to_path_buf());
            }
        }

        let mut active_watches = 0;
        for dir in &watched_dirs {
            if dir.exists() {
                match watcher.watch(dir, RecursiveMode::NonRecursive) {
                    Ok(_) => {
                        println!("[*] Watching canary perimeter sector: {:?}", dir);
                        active_watches += 1;
                    }
                    Err(e) => {
                        eprintln!("[!] Warning: Could not attach filesystem watcher to {:?}: {:?}", dir, e);
                    }
                }
            }
        }

        if active_watches == 0 {
            eprintln!("[!] Warning: No active filesystem watches established. Decoy perimeter running in degraded mode.");
        }

        let traps_ref = Arc::clone(&self.traps);
        let config_ref = Arc::clone(&self.config);
        let broadcaster = self.broadcaster.clone();

        thread::spawn(move || {
            let mut last_event_time: Option<(PathBuf, Instant)> = None;

            for res in rx {
                match res {
                    Ok(event) => {
                        let kind_str = match event.kind {
                            EventKind::Modify(_) => "Modified",
                            EventKind::Remove(_) => "Deleted",
                            EventKind::Create(_) => "Created/Overwritten",
                            _ => continue,
                        };

                        for path in event.paths {
                            // Find if this path corresponds to one of our canaries
                            if let Some(trap) = traps_ref.iter().find(|t| t.path == path) {
                                // Debounce rapid consecutive writes to the same file within 800ms
                                if let Some((ref last_p, ref last_t)) = last_event_time {
                                    if last_p == &path && last_t.elapsed() < Duration::from_millis(800) {
                                        continue;
                                    }
                                }
                                last_event_time = Some((path.clone(), Instant::now()));

                                let cfg = config_ref.lock().unwrap_or_else(|e| e.into_inner()).clone();
                                let mut incident = build_incident(trap, kind_str, &cfg);

                                println!("\n[!] CRUMBLE WALL BREACH DETECTED!");
                                println!("    Canary ID:   {}", incident.canary_id);
                                println!("    File:        {:?}", incident.file_path);
                                println!("    Event:       {}", incident.event_kind);
                                println!("    Entropy:     {:.2} (Spike: {})", incident.shannon_entropy, incident.is_entropy_spike);

                                if let Some(pid) = incident.culprit_pid {
                                    println!("    Culprit PID: {} ({:?})", pid, incident.culprit_process_name);

                                    // Auto-containment trigger
                                    if cfg.auto_contain {
                                        println!("    [+] Auto-Containment active: Executing '{}' on PID {}...", cfg.containment_action, pid);
                                        match execute_containment(pid, &cfg.containment_action, &cfg) {
                                            Ok(msg) => {
                                                println!("    [SUCCESS] {}", msg);
                                                incident.containment_status = msg.clone();
                                                broadcaster.broadcast(&IpcMessage::ContainmentExecuted {
                                                    pid,
                                                    result: msg,
                                                });
                                            }
                                            Err(err) => {
                                                println!("    [ERROR] Containment failed: {}", err);
                                                incident.containment_status = format!("Failed: {}", err);
                                            }
                                        }
                                    }
                                }

                                // Broadcast breach incident over IPC to Electron & Python Agent
                                broadcaster.broadcast(&IpcMessage::CanaryBreached { incident });
                            }
                        }
                    }
                    Err(e) => eprintln!("[!] Watcher event channel error: {:?}", e),
                }
            }
        });

        // Keep watcher handle alive with periodic health broadcast
        loop {
            thread::sleep(Duration::from_secs(15));
            let cfg = self.config.lock().unwrap_or_else(|e| e.into_inner()).clone();
            self.broadcaster.broadcast(&IpcMessage::Heartbeat {
                status: "ACTIVE_MONITORING".to_string(),
                active_traps: self.traps.len(),
                auto_contain_enabled: cfg.auto_contain,
            });
        }
    }
}
