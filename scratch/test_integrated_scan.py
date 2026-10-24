import re
import subprocess
import winreg

def get_winget_upgrade_candidates():
    upgrades = {}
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
            start = False
            for line in lines:
                if line.startswith("---"):
                    start = True
                    continue
                if not start or not line.strip() or "upgrades available" in line or "package(s) have" in line:
                    continue
                parts = re.split(r"\s{2,}", line.strip())
                if len(parts) >= 4:
                    name = parts[0].strip()
                    pkg_id = parts[1].strip()
                    cur_v = parts[2].strip()
                    avail_v = parts[3].strip()
                    entry = {
                        "name": name,
                        "winget_id": pkg_id,
                        "current_version": cur_v,
                        "available_version": avail_v,
                    }
                    upgrades[name.lower()] = entry
                    upgrades[pkg_id.lower()] = entry
    except Exception as e:
        print("Winget error:", e)
    return upgrades

COMMON_WINGET_MAPPINGS = {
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
    "dbeaver": "DBeaver.DBeaver.Community",
    "notepad++": "Notepad++.Notepad++",
    "mozilla firefox": "Mozilla.Firefox",
}

def _resolve_winget_id(app_name):
    norm = app_name.lower()
    for k, v in COMMON_WINGET_MAPPINGS.items():
        if k in norm:
            return v
    return None

winget_upgrades = get_winget_upgrade_candidates()
print(f"Total winget upgrade candidates: {len(winget_upgrades)}")

apps = {}
hives = [
    (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", winreg.KEY_READ | winreg.KEY_WOW64_64KEY),
    (winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", winreg.KEY_READ | winreg.KEY_WOW64_32KEY),
    (winreg.HKEY_CURRENT_USER, r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall", winreg.KEY_READ),
]

for root_hive, subkey_path, access_mask in hives:
    try:
        with winreg.OpenKey(root_hive, subkey_path, 0, access_mask) as key:
            for i in range(winreg.QueryInfoKey(key)[0]):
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
                        if any(name_lower.endswith(sfx) for sfx in [" documents", " examples and samples", " documentation", " help"]):
                            continue

                        version = _get_val("DisplayVersion") or "Unknown"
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

                        apps[name_lower] = {
                            "name": name,
                            "version": version,
                            "winget_id": wid,
                            "available_version": avail_v,
                        }
                except OSError:
                    continue
    except OSError:
        continue

print(f"Total scanned apps: {len(apps)}")
print("--- Apps with REAL available upgrades ---")
for k, v in apps.items():
    if v["available_version"]:
        print(f"  {v['name']}: {v['version']} -> {v['available_version']} (ID: {v['winget_id']})")
