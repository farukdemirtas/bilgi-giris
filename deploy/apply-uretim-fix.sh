#!/bin/bash
set -euo pipefail
tar -xzf /tmp/tekgiris-uretim-fix.tgz -C /var/www/tekgiris
pm2 restart bilgi-api --update-env
sleep 2
python3 - << 'PY'
import json, time, urllib.request, urllib.error

def post(url, body, headers=None):
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"Content-Type":"application/json", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:300]
    except Exception as e:
        return 0, str(e)

def get(url, headers):
    req = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode())

st, data = (0, None)
for i in range(8):
    st, data = post("http://127.0.0.1:5181/api/auth/login", {"username":"yesil","password":"55"})
    if st == 200:
        break
    time.sleep(1)
print("login", st)
token = data["token"]
s = get("http://127.0.0.1:5181/api/summary?mode=live", {"Authorization": "Bearer "+token})
u = s.get("uretim") or {}
print("todayTotal", u.get("todayTotal"))
print("avgEfficiency", u.get("avgEfficiency"))
print("avgEfficiencyCount", u.get("avgEfficiencyCount"))
print("prevAvgEfficiency", u.get("prevAvgEfficiency"))
print("yesterdayTotal", u.get("yesterdayTotal"))
print("online", u.get("online"), "err", u.get("error"))
print("SUMMARY_OK")
PY
rm -f /tmp/tekgiris-uretim-fix.tgz
echo DEPLOY_OK
