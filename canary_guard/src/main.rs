use canary_guard::config::CanaryConfig;
use canary_guard::ipc::IpcBroadcaster;
use canary_guard::service;
use canary_guard::traps::deploy_all_traps;
use canary_guard::watcher::CanaryWatcher;
use std::env;
use std::sync::{Arc, Mutex};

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
    let args: Vec<String> = env::args().collect();

    // 1. Silent Windows Service Dispatcher (Runs under SCM)
    if args.iter().any(|a| a == "--service") {
        return service::run_as_service();
    }

    print_banner();

    let mut config = CanaryConfig::default();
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
            "--install-service" => {
                println!("[*] Installing SystemRevampCanary as a Windows Service...");
                match service::install_service(None, config.auto_contain) {
                    Ok(_) => {
                        println!("[✓] Successfully installed SystemRevampCanary service into Windows SCM!");
                        println!("    Start Type: Automatic (Boot-time)");
                        println!("    Recovery: Auto-restart on failure (5s, 10s, 60s)");
                        return Ok(());
                    }
                    Err(e) => {
                        eprintln!("[x] Error installing Windows Service: {}", e);
                        std::process::exit(1);
                    }
                }
            }
            "--uninstall-service" => {
                println!("[*] Stopping and removing SystemRevampCanary Windows Service...");
                match service::uninstall_service() {
                    Ok(_) => {
                        println!("[✓] SystemRevampCanary Windows Service successfully uninstalled.");
                        return Ok(());
                    }
                    Err(e) => {
                        eprintln!("[x] Error uninstalling Windows Service: {}", e);
                        std::process::exit(1);
                    }
                }
            }
            "--start-service" => {
                println!("[*] Starting SystemRevampCanary Windows Service...");
                match service::start_service() {
                    Ok(_) => {
                        println!("[✓] Service start signal dispatched successfully.");
                        return Ok(());
                    }
                    Err(e) => {
                        eprintln!("[x] Error starting Windows Service: {}", e);
                        std::process::exit(1);
                    }
                }
            }
            "--stop-service" => {
                println!("[*] Stopping SystemRevampCanary Windows Service...");
                match service::stop_service() {
                    Ok(_) => {
                        println!("[✓] Service stop signal dispatched successfully.");
                        return Ok(());
                    }
                    Err(e) => {
                        eprintln!("[x] Error stopping Windows Service: {}", e);
                        std::process::exit(1);
                    }
                }
            }
            "--status-service" => {
                match service::query_service_status() {
                    Ok(st) => {
                        println!("[*] SystemRevampCanary Service Status: {}", st);
                        return Ok(());
                    }
                    Err(e) => {
                        eprintln!("[x] Error querying Windows Service: {}", e);
                        std::process::exit(1);
                    }
                }
            }
            "--help" | "-h" => {
                println!("Usage: canary-guard.exe [OPTIONS]");
                println!();
                println!("Operational Options:");
                println!("  --auto-contain                Enable auto-suspension/termination of culprit processes");
                println!("  --action <suspend|terminate>  Containment action (default: suspend)");
                println!("  --pipe <path>                 Named pipe path (default: \\\\.\\pipe\\SystemRevampCanary)");
                println!("  --install-only                Deploy decoy canaries to disk and exit");
                println!();
                println!("Enterprise Windows Service Commands (Requires Elevation):");
                println!("  --service                     Run in SCM service mode (called by Windows services.msc)");
                println!("  --install-service             Register SystemRevampCanary as an auto-start Windows Service");
                println!("  --uninstall-service           Stop and remove SystemRevampCanary from Windows SCM");
                println!("  --start-service               Start the SystemRevampCanary Windows Service");
                println!("  --stop-service                Stop the SystemRevampCanary Windows Service");
                println!("  --status-service              Query current Windows Service status");
                println!("  --help, -h                    Display this help menu");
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
