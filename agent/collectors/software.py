import os
import platform
import subprocess
import time
from typing import List, Dict, Any, Optional

_WINGET_CACHE: Dict[str, Dict[str, str]] = {}
_LAST_WINGET_SCAN_TIME: float = 0.0
WINGET_CACHE_TTL_SECONDS: float = 14400.0  # 4 hours TTL to avoid repeated 15s subprocess CPU spikes

COMMON_WINGET_MAPPINGS: Dict[str, str] = {
    "google chrome": "Google.Chrome",
    "git": "Git.Git",
    "visual studio code": "Microsoft.VisualStudioCode",
    "python": "Python.Python.3",
    "node.js": "OpenJS.NodeJS",
    "nodejs": "OpenJS.NodeJS",
    "vlc media player": "VideoLAN.VLC",
    "7-zip": "7zip.7zip",
    "zoom": "Zoom.Zoom",
    "docker desktop": "Docker.DockerDesktop",
    "postman": "Postman.Postman",
    "dbeaver": "dbeaver.dbeaver",
    "notepad++": "Notepad++.Notepad++",
    "mozilla firefox": "Mozilla.Firefox",
}


def _resolve_winget_id(app_name: str) -> Optional[str]:
    norm = app_name.lower()
    for k, v in COMMON_WINGET_MAPPINGS.items():
        if k in norm:
            return v
    return None


def get_winget_upgrade_candidates(force_refresh: bool = False, ttl_seconds: float = WINGET_CACHE_TTL_SECONDS) -> Dict[str, Dict[str, str]]:
    """
    Parses live winget upgrade table to find real available upgrades, exact package IDs,
    and target versions on Windows endpoints. Utilizes a TTL cache to prevent CPU spikes.
    """
    global _WINGET_CACHE, _LAST_WINGET_SCAN_TIME
    now = time.time()
    if not force_refresh and _WINGET_CACHE and (now - _LAST_WINGET_SCAN_TIME) < ttl_seconds:
        return _WINGET_CACHE

    upgrades: Dict[str, Dict[str, str]] = {}
    try:
        res = subprocess.run(
            ["winget", "upgrade", "--accept-source-agreements"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
        if res.returncode == 0 or "upgrades available" in res.stdout:
            lines = res.stdout.splitlines()
            header_idx = -1
            for i, line in enumerate(lines):
                if line.startswith("---") and i > 0:
                    header_idx = i - 1
                    break

            if header_idx >= 0:
                h = lines[header_idx]
                try:
                    i_id = h.index("Id")
                    i_ver = h.index("Version")
                    i_av = h.index("Available")
                    i_src = h.index("Source")
                except ValueError:
                    i_id, i_ver, i_av, i_src = 61, 100, 115, 130

                for line in lines[header_idx + 2:]:
                    if not line.strip() or "upgrades available" in line or "package(s) have" in line:
                        continue
                    if len(line) >= i_src:
                        name = line[:i_id].strip()
                        pkg_id = line[i_id:i_ver].strip()
                        cur_v = line[i_ver:i_av].strip()
                        avail_v = line[i_av:i_src].strip()

                        if pkg_id and avail_v:
                            entry = {
                                "name": name,
                                "winget_id": pkg_id,
                                "current_version": cur_v,
                                "available_version": avail_v,
                            }
                            upgrades[name.lower()] = entry
                            upgrades[pkg_id.lower()] = entry
            _WINGET_CACHE = upgrades
            _LAST_WINGET_SCAN_TIME = now
            return upgrades
    except Exception:
        pass
    # Fallback: preserve stale _WINGET_CACHE instead of returning empty dict on transient failure
    return _WINGET_CACHE if _WINGET_CACHE else upgrades


def scan_windows_registry(force_refresh: bool = False) -> List[Dict[str, Any]]:
    import winreg
    apps = {}
    winget_upgrades = get_winget_upgrade_candidates(force_refresh=force_refresh)

    hives = [
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", winreg.KEY_READ | winreg.KEY_WOW64_64KEY),
        (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", winreg.KEY_READ | winreg.KEY_WOW64_32KEY),
        (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", winreg.KEY_READ),
    ]

    for root_hive, subkey_path, access_mask in hives:
        try:
            with winreg.OpenKey(root_hive, subkey_path, 0, access_mask) as key:
                num_subkeys = winreg.QueryInfoKey(key)[0]
                for i in range(num_subkeys):
                    try:
                        subkey_name = winreg.EnumKey(key, i)
                        with winreg.OpenKey(key, subkey_name) as subkey:
                            def _get_val(name):
                                try:
                                    val, _ = winreg.QueryValueEx(subkey, name)
                                    return str(val).strip() if val else ""
                                except OSError:
                                    return ""

                            name = _get_val("DisplayName")
                            if not name or _get_val("SystemComponent") == "1" or name.startswith("KB"):
                                continue

                            name_lower = name.lower()
                            # Filter out non-application sub-components, documentation, and samples
                            if any(name_lower.endswith(sfx) for sfx in [" documents", " examples and samples", " documentation", " help"]):
                                continue

                            version = _get_val("DisplayVersion") or "Unknown"
                            publisher = _get_val("Publisher")
                            install_location = _get_val("InstallLocation")
                            display_icon = _get_val("DisplayIcon")

                            # Match against live winget upgrade candidates
                            upgrade_info = None
                            if name_lower in winget_upgrades:
                                upgrade_info = winget_upgrades[name_lower]
                            else:
                                mapped_id = _resolve_winget_id(name)
                                if mapped_id and mapped_id.lower() in winget_upgrades:
                                    upgrade_info = winget_upgrades[mapped_id.lower()]
                                else:
                                    for k, v in winget_upgrades.items():
                                        if len(k) > 3 and (k == name_lower or k in name_lower or name_lower in k):
                                            upgrade_info = v
                                            break

                            wid = upgrade_info["winget_id"] if upgrade_info else _resolve_winget_id(name)
                            avail_v = upgrade_info["available_version"] if upgrade_info else None
                            is_pkg_managed = bool(wid)

                            if name_lower not in apps or (apps[name_lower]["version"] == "Unknown" and version != "Unknown"):
                                apps[name_lower] = {
                                    "name": name,
                                    "version": version,
                                    "publisher": publisher,
                                    "install_path": install_location or display_icon,
                                    "winget_id": wid,
                                    "available_version": avail_v,
                                    "is_package_managed": is_pkg_managed,
                                }
                    except OSError:
                        continue
        except OSError:
            continue

    return list(apps.values())


def scan_linux_packages() -> List[Dict[str, Any]]:
    apps = []
    # Try dpkg
    try:
        res = subprocess.run(
            ["dpkg-query", "-W", "-f=${Package}\t${Version}\t${Maintainer}\n"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if res.returncode == 0:
            for line in res.stdout.splitlines():
                parts = line.split("\t")
                if len(parts) >= 2:
                    apps.append({
                        "name": parts[0],
                        "version": parts[1],
                        "publisher": parts[2] if len(parts) > 2 else "",
                        "install_path": "",
                        "winget_id": None,
                        "available_version": None,
                        "is_package_managed": True,
                    })
            return apps
    except Exception:
        pass

    # Try rpm
    try:
        res = subprocess.run(
            ["rpm", "-qa", "--queryformat", "%{NAME}\t%{VERSION}\t%{VENDOR}\n"],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if res.returncode == 0:
            for line in res.stdout.splitlines():
                parts = line.split("\t")
                if len(parts) >= 2:
                    apps.append({
                        "name": parts[0],
                        "version": parts[1],
                        "publisher": parts[2] if len(parts) > 2 else "",
                        "install_path": "",
                        "winget_id": None,
                        "available_version": None,
                        "is_package_managed": True,
                    })
            return apps
    except Exception:
        pass

    return apps


def collect_installed_software(force_refresh: bool = False) -> List[Dict[str, Any]]:
    system = platform.system()
    if system == "Windows":
        return scan_windows_registry(force_refresh=force_refresh)
    elif system == "Linux":
        return scan_linux_packages()
    return []
