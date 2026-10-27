mod config;
mod containment;
mod forensics;
mod ipc;
mod traps;
mod watcher;

use config::CanaryConfig;
use ipc::IpcBroadcaster;
use std::env;
use std::sync::{Arc, Mutex};
use traps::deploy_all_traps;
use watcher::CanaryWatcher;

fn print_banner() {
    println!(r#"
  _____                 _           _____                     _ 
 / ____|               | |         / ____|                   | |
| (___  _   _ ___  ___ | |_ ___   | |  __ _   _  __ _ _ __ __| |
 \___ \| | | / __|/ _ \| __/ _ \  | | |_ | | | |/ _` | '__/ _` |
 ____) | |_| \__ \ (_) | || (_) | | |__| | |_| | (_| | | | (_| |
|_____/ \__, |___/\___/ \__\___/   \_____|\__,_|\__,_|_|  \__,_|
         __/ |                                                  
        |___/        CRUMBLE WALL & CANARY TRIPWIRE DAEMON v2.0
"#);
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    print_banner();

    let mut config = CanaryConfig::default();
    let args: Vec<String> = env::args().collect();

    let mut install_only = false;

    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--auto-contain" => {
                config.auto_contain = true;
                println!("[+] Auto-Containment Enabled: Rogue processes modifying canaries will be contained.");
            }
            "--action" => {
                if i + 1 < args.len() {
                    config.containment_action = args[i + 1].clone();
                    i += 1;
                }
            }
            "--pipe" => {
                if i + 1 < args.len() {
                    config.pipe_name = args[i + 1].clone();
                    i += 1;
                }
            }
            "--install-only" => {
                install_only = true;
            }
            "--help" | "-h" => {
                println!("Usage: canary-guard.exe [OPTIONS]");
                println!();
                println!("Options:");
                println!("  --auto-contain          Enable auto-suspension/termination of culprit processes");
                println!("  --action <suspend|terminate>  Containment action (default: suspend)");
                println!("  --pipe <path>           Named pipe path (default: \\\\.\\pipe\\SystemRevampCanary)");
                println!("  --install-only          Deploy decoy canaries to disk and exit");
                println!("  --help, -h              Display this help menu");
                return Ok(());
            }
            _ => {}
        }
        i += 1;
    }

    println!("[*] Initializing System Revamp Decoy Perimeter...");
    let traps = deploy_all_traps(&config);
    println!("[+] Deployed {} active canary tripwires across monitored sectors:", traps.len());
    for trap in &traps {
        println!("    [{:?}] {} -> {:?}", trap.tier, trap.filename, trap.path);
    }

    if install_only {
        println!("[+] Canaries deployed successfully. Exiting (--install-only).");
        return Ok(());
    }

    let shared_config = Arc::new(Mutex::new(config.clone()));
    let broadcaster = IpcBroadcaster::new();

    println!("[*] Starting Windows Named Pipe IPC Server on: {}", config.pipe_name);
    broadcaster.start_server(&config.pipe_name, Arc::clone(&shared_config));

    println!("[*] Activating high-performance Crumble Wall Watcher...");
    println!("[*] Press Ctrl+C to terminate monitor.\n");

    let watcher = CanaryWatcher::new(traps, shared_config, broadcaster);
    watcher.start()?;

    Ok(())
}
