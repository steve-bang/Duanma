set -e
cd /home/claude/pfm
python3 c21.py >/dev/null
rm -f merged/c21_*
python3 - <<'PY'
import json
M='/home/claude/pfm/merged/canvas.json'
d=json.load(open(M))
for k in [k for k in d['boards'] if k.startswith('c21_')]:
    del d['boards'][k]
    if k in d['order']: d['order'].remove(k)
json.dump(d,open(M,'w'),ensure_ascii=False)
PY
python3 /tmp/addc.py 21 /home/claude/pfm/out21 >/dev/null
python3 br/tag.py
python3 - <<'PY'
import json
M='/home/claude/pfm/merged/canvas.json'
d=json.load(open(M))
for k,b in d['boards'].items():
    if k.startswith('c21_') and 'Main' not in k: b['h']+=40
json.dump(d,open(M,'w'),ensure_ascii=False)
PY
pkill -TERM -u 0 -f '/opt/frame-emulator/(program|sets)/[0-9a-f]{64}/[^ ]+ serve ' || true
rm -rf emum && mkdir -p emum/project && cp merged/* emum/project/
