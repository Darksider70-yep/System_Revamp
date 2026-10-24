import subprocess
import re

res = subprocess.run(['winget', 'upgrade', '--accept-source-agreements'], capture_output=True, text=True, timeout=15)
lines = res.stdout.splitlines()
start = False
upgrades = {}
for line in lines:
    if line.startswith('---'):
        start = True
        continue
    if not start or not line.strip() or 'upgrades available' in line or 'package(s) have' in line:
        continue
    parts = re.split(r'\s{2,}', line.strip())
    if len(parts) >= 4:
        name = parts[0]
        pkg_id = parts[1]
        cur_v = parts[2]
        avail_v = parts[3]
        upgrades[name.lower()] = {
            'name': name,
            'winget_id': pkg_id,
            'current_version': cur_v,
            'available_version': avail_v,
        }

print(f"Parsed {len(upgrades)} real upgrades:")
for k, v in list(upgrades.items())[:10]:
    print(f"  {v['name']} ({v['winget_id']}): {v['current_version']} -> {v['available_version']}")
