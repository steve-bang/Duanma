import json,re,shutil,sys
num=sys.argv[1]; src=sys.argv[2]; M='/home/claude/pfm/merged/'
d=json.load(open(M+'canvas.json')); c=json.load(open(f'{src}/canvas.json'))
base=max(b['y']+b['h'] for b in d['boards'].values())+200
tok={'canvas':'#0A1424','surface':'#101F34','surface-raised':'#172B46','hairline':'#243B58','muted':'#1B3050','border-control':'#6E839C','ink':'#EAF0F7','ink-secondary':'#A3B3C7','ink-tertiary':'#8DA1B9','ink-disabled':'#5E7189','primary':'#A29CFF','primary-hover':'#BAB6FF','primary-tint':'#221F55','on-primary':'#0A1424','accent':'#6C67E0','income':'#3CC999','income-fill':'#2FB586','income-tint':'#10372E','expense':'#F2829B','expense-tint':'#3F1F2A','transfer':'#6AAEF0','transfer-tint':'#15304A','warning':'#E0A23E','warning-fill':'#D79A32','warning-tint':'#3A2E14','error':'#F58074','error-tint':'#3B2025'}
blk=';'.join(f'--{k}:{v}' for k,v in tok.items())
cat={'#5B52F0':'#A29CFF','#0E7C86':'#4FC3CC','#B27614':'#E0A23E','#8A4FBF':'#C79BF0','#5B6B7F':'#9AA9BC'}
def fix(t):
    for a,z in cat.items(): t=re.sub(re.escape(a),z,t,flags=re.I)
    t=re.sub(r'#fff\b','#0A1424',t,flags=re.I)
    return t.replace('rgba(13,40,69,0.10)','rgba(0,0,0,0.45)').replace('rgba(13,40,69,0.45)','rgba(0,0,0,0.5)')
for fn,b in c['boards'].items():
    nf=f'c{num}_{fn}'; shutil.copy(f'{src}/{fn}',M+nf)
    nb=dict(b); nb['y']=base+b['y']; nb['title']=f'[{num}] '+b['title']; d['boards'][nf]=nb
    if nf not in d['order']: d['order'].append(nf)
    if fn=='Main.dc.html': continue
    s=open(M+nf).read(); m=re.search(r'--canvas:[^"\']*',s)
    out=fix(s[:m.end()].replace(m.group(0),'@@B@@')).replace('@@B@@',blk)+fix(s[m.end():])
    out=re.sub(r'<title>(.*?)</title>',r'<title>\1 · Dark</title>',out,count=1)
    df=nf.replace('.dc.html','_dark.dc.html'); open(M+df,'w').write(out)
    db=dict(nb); db['x']=nb['x']+3280; db['title']=nb['title']+' · Dark'; d['boards'][df]=db; d['order'].append(df)
json.dump(d,open(M+'canvas.json','w'),ensure_ascii=False); print(len(d['boards']))
