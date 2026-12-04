import re,glob,sys
sys.path.insert(0,'/home/claude/pfm/br')
from brmap import B,P,label
M='/home/claude/pfm/merged/'
done=set(); miss=[]
for f in sorted(glob.glob(M+'c*_*.dc.html')):
    if f.endswith('Main.dc.html'): continue
    s=open(f).read()
    if 'cap brline' in s: s=re.sub(r'<div class="cap brline".*?</div>','',s)
    pos=0; out=[]; n=0
    badges=[(m.start(),m.group(1)) for m in re.finditer(r'<span class="badge" style="background:var\(--primary-tint\);color:var\(--primary\)">([A-Z]+-\d+[a-z]?)</span>',s)]
    ins=[]
    for i,(st,sid) in enumerate(badges):
        lab=label(sid) if sid in P else label(re.sub(r'[a-z]$','',sid))
        if lab is None: miss.append((f,sid)); continue
        nxt=badges[i+1][0] if i+1<len(badges) else len(s)
        m=re.search(r'<div class="cap">Đi tới:[^<]*</div>',s[st:nxt])
        if not m: miss.append((f,sid,'nogoto')); continue
        end=st+m.end()
        ins.append((end,f'<div class="cap brline" style="color:var(--ink-secondary)"><b style="font-weight:600">BR:</b> {lab}</div>'))
        done.add(sid)
    for end,h in sorted(ins,reverse=True): s=s[:end]+h+s[end:]
    open(f,'w').write(s)
print(len(done),'tagged; missing',miss[:10])
