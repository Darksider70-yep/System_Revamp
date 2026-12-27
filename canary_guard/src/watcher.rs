use crate::config::CanaryConfig;
use crate::containment::execute_containment;
use crate::forensics::build_incident;
use crate::ipc::{IpcBroadcaster, IpcMessage};
use crate::traps::{calculate_sha256, CanaryTrap};
use notify::{Config, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::{HashMap, HashSet};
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
        let mut watcher = match RecommendedWatcher::new(tx, Config::default()) {
            Ok(w) => Some(w),
            Err(e) => {
                eprintln!("[!] Warning: Could not initialize RecommendedWatcher ({:?}). Operating in polling-only fallback mode.", e);
                None
            }
        };

        // Collect unique parent directories of all traps
        let mut watched_dirs = HashSet::new();
        for trap in self.traps.iter() {
            if let Some(parent) = trap.path.parent() {
                watched_dirs.insert(parent.to_path_buf());
            }
        }

        let mut active_watches = 0;
        if let Some(ref mut w) = watcher {
            for dir in &watched_dirs {
                if dir.exists() {
                    match w.watch(dir, RecursiveMode::NonRecursive) {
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
        }

        if active_watches == 0 {
            println!("[!] Notice: Real-time IOCP watches active: 0. Dual-engine polling fallback will provide complete integrity coverage.");
        } else {
            println!("[+] Established {} active real-time IOCP filesystem sector watches.", active_watches);
        }

        let config_ref = Arc::clone(&self.config);
        let broadcaster = self.broadcaster.clone();

        // Shared map to track last incident timestamps per canary to debounce and avoid duplicate alerts
        let last_incident_timestamps: Arc<Mutex<HashMap<String, Instant>>> =
            Arc::new(Mutex::new(HashMap::new()));

        let handle_breach = {
            let config_ref = Arc::clone(&config_ref);
            let broadcaster = broadcaster.clone();
            let timestamps_ref = Arc::clone(&last_incident_timestamps);

            move |trap: &CanaryTrap, event_kind: &str| {
                // Debounce rapid duplicate notifications for same canary within 1.5 seconds
                {
                    let mut ts_map = timestamps_ref.lock().unwrap_or_else(|e| e.into_inner());
                    if let Some(last_ts) = ts_map.get(&trap.id) {
                        if last_ts.elapsed() < Duration::from_millis(1500) {
                            return;
                        }
                    }
                    ts_map.insert(trap.id.clone(), Instant::now());
                }

                let cfg = config_ref.lock().unwrap_or_else(|e| e.into_inner()).clone();
                let mut incident = build_incident(trap, event_kind, &cfg);

                println!("\n[!] CRUMBLE WALL BREACH DETECTED!");
                println!("    Canary ID:   {}", incident.canary_id);
                println!("    File:        {:?}", incident.file_path);
                println!("    Event:       {}", incident.event_kind);
                println!("    Entropy:     {:.2} (Spike: {})", incident.shannon_entropy, incident.is_entropy_spike);

                if let Some(pid) = incident.culprit_pid {
                    println!(
                        "    Culprit PID: {} ({:?}) [Source: {}]",
                        pid, incident.culprit_process_name, incident.attribution_source
                    );

                    // Auto-containment guardrail: require entropy spike AND high-confidence Restart Manager handle attribution
                    if cfg.auto_contain {
                        if !incident.is_entropy_spike {
                            println!("    [GUARD] Auto-Containment held: entropy ({:.2}) below threshold ({:.2}). Alert only.", incident.shannon_entropy, cfg.entropy_threshold);
                            incident.containment_status = "Alert Only (Entropy Below Threshold)".to_string();
                        } else if incident.attribution_source != "restart_manager" {
                            println!("    [GUARD] Auto-Containment held: low-confidence attribution ('{}'). Alert only.", incident.attribution_source);
                            incident.containment_status = format!("Alert Only (Low-Confidence Attribution: {})", incident.attribution_source);
                        } else {
                            println!("    [+] Auto-Containment active: Executing '{}' on PID {}...", cfg.containment_action, pid);
                            match execute_containment(
                                pid,
                                incident.culprit_process_name.as_deref(),
                                &cfg.containment_action,
                                &cfg,
                            ) {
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
                }

                // Broadcast breach incident over IPC to Electron & Python Agent
                broadcaster.broadcast(&IpcMessage::CanaryBreached { incident: Box::new(incident) });
            }
        };

        // Engine A: Real-time event worker thread
        let handle_breach_iocp = handle_breach.clone();
        let traps_iocp = Arc::clone(&self.traps);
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
                            if let Some(trap) = traps_iocp.iter().find(|t| t.path == path) {
                                if let Some((ref last_p, ref last_t)) = last_event_time {
                                    if last_p == &path && last_t.elapsed() < Duration::from_millis(800) {
                                        continue;
                                    }
                                }
                                last_event_time = Some((path.clone(), Instant::now()));

                                handle_breach_iocp(trap, kind_str);
                            }
                        }
                    }
                    Err(e) => eprintln!("[!] Watcher event channel notice: {:?}", e),
                }
            }
        });

        // Engine B: Polling Fallback Loop (every 5 seconds)
        // Eliminates IOCP buffer overflow gaps and protects unmonitored sectors
        let traps_polling = Arc::clone(&self.traps);
        let handle_breach_polling = handle_breach;
        thread::spawn(move || {
            loop {
                thread::sleep(Duration::from_secs(5));

                for trap in traps_polling.iter() {
                    if !trap.path.exists() {
                        handle_breach_polling(trap, "Deleted");
                    } else {
                        match calculate_sha256(&trap.path) {
                            Some(current_hash) => {
                                if current_hash != trap.expected_sha256 {
                                    handle_breach_polling(trap, "Modified");
                                }
                            }
                            None => {
                                // File exists but could not be read after 3 shared-mode retries (likely exclusively locked)
                                handle_breach_polling(trap, "Locked / Unreadable");
                            }
                        }
                    }
                }
            }
        });

        // Keep main watcher loop alive with periodic health broadcast every 15s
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
