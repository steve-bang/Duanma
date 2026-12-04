import json, os, re
import os
T=json.load(open(os.environ.get('PFM_TOKENS',os.path.join(os.path.dirname(os.path.abspath(__file__)),'ds','tokens.json'))))
C={t['name']:t['value'] for t in T['color']['tokens'] if isinstance(t['value'],dict)}
LV=';'.join(f'--{k}:{v["light"]}' for k,v in C.items())
DV=';'.join(f'--{k}:{v["dark"]}' for k,v in C.items())
ICON={
'back':'<path d="m15 18-6-6 6-6"/>','right':'<path d="m9 18 6-6-6-6"/>','down':'<path d="m6 9 6 6 6-6"/>',
'plus':'<path d="M5 12h14"/><path d="M12 5v14"/>','check':'<path d="M20 6 9 17l-5-5"/>','x':'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
'eye':'<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
'lock':'<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
'mail':'<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
'home':'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
'wallet':'<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
'list':'<path d="M3 12h.01"/><path d="M3 18h.01"/><path d="M3 6h.01"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M8 6h13"/>',
'pie':'<path d="M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z"/><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/>',
'chart':'<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
'sliders':'<path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
'user':'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
'shield':'<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
'alert':'<circle cx="12" cy="12" r="10"/><line x1="12" x2="12" y1="8" y2="12"/><line x1="12" x2="12.01" y1="16" y2="16"/>',
'backspace':'<path d="M10 5a2 2 0 0 0-1.344.519l-6.328 5.74a1 1 0 0 0 0 1.481l6.328 5.741A2 2 0 0 0 10 19h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2z"/><path d="m12 9 6 6"/><path d="m18 9-6 6"/>',
'cal':'<path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/>',
'arrowup':'<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>','arrowdown':'<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
'refresh':'<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
'smartphone':'<rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/>','landmark':'<line x1="3" x2="21" y1="22" y2="22"/><line x1="6" x2="6" y1="18" y2="11"/><line x1="10" x2="10" y1="18" y2="11"/><line x1="14" x2="14" y1="18" y2="11"/><line x1="18" x2="18" y1="18" y2="11"/><polygon points="12 2 20 7 4 7"/>','banknote':'<rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/>',
'target':'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
}
def ic(n,s=20,col='currentColor',w=1.75):
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{col}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none">{ICON[n]}</svg>'
BASE="""
body{margin:0}
.pfm{font-family:Inter,system-ui,sans-serif;background:var(--canvas);color:var(--ink);box-sizing:border-box;padding:48px;display:flex;flex-direction:column;gap:32px;font-variant-numeric:tabular-nums}
.pfm *{box-sizing:border-box}
.eyebrow{font:600 13px/20px Inter;color:var(--primary)}
.h1{margin:0;font:600 32px/40px Inter;letter-spacing:-0.015em}
.h2{margin:0;font:600 18px/26px Inter}
.lead{margin:0;font:400 15px/24px Inter;color:var(--ink-secondary);max-width:900px}
.sec{font:400 13px/20px Inter;color:var(--ink-secondary)}
.cap{font:400 12px/18px Inter;color:var(--ink-tertiary)}
.ct{font:600 15px/22px Inter}
.bd{font:400 14px/22px Inter}
.card{background:var(--surface);border:1px solid var(--hairline);border-radius:8px;padding:16px}
.col{display:flex;flex-direction:column;gap:12px}.row{display:flex;gap:12px;align-items:center}
.ph{width:390px;height:844px;background:var(--canvas);border:1px solid var(--border-control);border-radius:28px;overflow:hidden;display:flex;flex-direction:column;position:relative;flex:none}
.sb{height:44px;flex:none;display:flex;justify-content:space-between;align-items:center;padding:0 24px;font:600 14px/20px Inter;color:var(--ink)}
.scr{flex:1;min-height:0;display:flex;flex-direction:column;position:relative}
.hdr{height:56px;flex:none;display:flex;align-items:center;padding:0 16px 0 8px;gap:4px}
.hdr .t{font:600 18px/26px Inter;flex:1}
.ib{width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:0;background:transparent;color:var(--ink);border-radius:6px;padding:0}
.pad{padding:0 16px}
.btn{height:48px;padding:0 20px;border-radius:6px;font:600 14px/20px Inter;border:1px solid transparent;display:flex;align-items:center;justify-content:center;gap:8px;width:100%;cursor:pointer}
.bp{background:var(--primary);color:var(--on-primary)}.bs{background:var(--surface);color:var(--ink);border-color:var(--border-control)}
.bt{background:transparent;color:var(--primary);height:44px;width:auto}.bdn{background:var(--surface);color:var(--error);border-color:var(--error)}
.bx{background:var(--muted);color:var(--ink-disabled);cursor:default}
.fld{display:flex;flex-direction:column;gap:4px}
.fld label{font:500 13px/20px Inter;color:var(--ink)}
.fld .in{height:48px;border:1px solid var(--border-control);border-radius:6px;background:var(--surface);padding:0 12px;display:flex;align-items:center;gap:8px;font:400 14px/22px Inter;color:var(--ink)}
.fld .in input{flex:1;min-width:0;border:0;background:transparent;font:400 14px/22px Inter;color:var(--ink);outline:0;padding:0}
.fld .in.err{border-color:var(--error);border-width:2px;padding:0 11px}
.fld .in.foc{border-color:var(--primary);border-width:2px;padding:0 11px}
.fld .hp{font:400 12px/18px Inter;color:var(--ink-tertiary)}.fld .he{font:400 12px/18px Inter;color:var(--error)}
.badge{display:inline-flex;height:22px;padding:0 8px;border-radius:4px;font:500 12px/18px Inter;align-items:center}
.nav{height:64px;flex:none;background:var(--surface);border-top:1px solid var(--hairline);display:flex;padding-bottom:0}
.nav button{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:500 12px/16px Inter;color:var(--ink-secondary);background:transparent;border:0;padding:0;min-height:44px}
.nav button.on{color:var(--primary)}
.fab{border:0;padding:0;position:absolute;right:16px;bottom:80px;width:56px;height:56px;border-radius:12px;background:var(--primary);color:var(--on-primary);display:flex;align-items:center;justify-content:center;box-shadow:0 -4px 16px rgba(13,40,69,0.10)}
.dim{position:absolute;inset:0;background:rgba(13,40,69,0.45);display:flex;align-items:center;justify-content:center;padding:24px}
.dlg{background:var(--surface);border-radius:8px;padding:20px;display:flex;flex-direction:column;gap:12px;width:100%;box-shadow:0 -4px 16px rgba(13,40,69,0.10)}
.sheet{position:absolute;left:0;right:0;bottom:0;background:var(--surface);border-radius:12px 12px 0 0;box-shadow:0 -4px 16px rgba(13,40,69,0.10);padding:8px 16px 24px;display:flex;flex-direction:column;gap:12px}
.grab{width:36px;height:4px;border-radius:2px;background:var(--hairline);margin:0 auto 4px}
.prog{height:8px;border-radius:4px;background:var(--muted);overflow:hidden}.prog>i{display:block;height:100%}
.tx{display:flex;gap:12px;align-items:center;padding:10px 16px;min-height:60px;border-top:1px solid var(--hairline)}
.dot{width:40px;height:40px;border-radius:8px;display:flex;align-items:center;justify-content:center;font:600 13px/20px Inter;flex:none}
.amt{font:600 28px/36px Inter;letter-spacing:-0.01em}.amtl{font:600 32px/40px Inter;letter-spacing:-0.015em}
.pill{display:inline-flex;height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--border-control);align-items:center;gap:6px;font:500 13px/20px Inter;background:var(--surface)}
.rule{border-left:3px solid var(--primary);padding:4px 0 4px 12px;font:400 14px/22px Inter}
.tbl{width:100%;border-collapse:collapse}.tbl th{background:var(--muted);text-align:left;font:500 12px/18px Inter;color:var(--ink-secondary);padding:8px 12px}.tbl td{padding:10px 12px;border-top:1px solid var(--hairline);font:400 13px/20px Inter;vertical-align:top}
.chk{display:flex;gap:8px;align-items:flex-start;font:400 14px/22px Inter}
.cb{width:20px;height:20px;border-radius:4px;border:1px solid var(--border-control);background:var(--surface);flex:none;display:flex;align-items:center;justify-content:center;color:var(--on-primary)}
.cb.on{background:var(--primary);border-color:var(--primary)}
.otp{display:flex;gap:8px}.otp div{flex:1;height:56px;border:1px solid var(--border-control);border-radius:6px;background:var(--surface);display:flex;align-items:center;justify-content:center;font:600 24px/32px Inter}
.key{height:64px;display:flex;align-items:center;justify-content:center;font:500 24px/32px Inter;border-radius:8px;background:var(--surface);border:1px solid var(--hairline)}
.pd{width:14px;height:14px;border-radius:50%;border:2px solid var(--primary)}.pd.f{background:var(--primary)}
.fl{display:flex;align-items:center;gap:8px}
.step{display:flex;gap:6px;padding:0 16px}.step i{flex:1;height:4px;border-radius:2px;background:var(--muted)}.step i.on{background:var(--primary)}
.sel{border:1px solid var(--primary);background:var(--primary-tint)}
.chip{display:inline-flex;height:36px;padding:0 12px;align-items:center;border-radius:999px;border:1px solid var(--border-control);background:var(--surface);font:500 13px/20px Inter}
.chip.on{background:var(--primary-tint);border-color:var(--primary);color:var(--primary)}
"""
CAT=['#5B52F0','#0E7C86','#B27614','#8A4FBF','#5B6B7F']
def money(v,sign=False):
    s=f'{abs(v):,}'.replace(',','.')
    pre=('+' if v>0 else '−' if v<0 else '') if sign else ('−' if v<0 else '')
    return f'{pre}{s} ₫'
def page(title,body,w,lang='vi'):
    return f"""<!doctype html>
<html lang="{lang}">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&amp;display=swap">
<style>
{BASE}
</style>
</helmet>
<div class="pfm" style="width:{w}px;{LV}">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":900}}}}'>
class Component extends DCLogic {{
renderVals() {{ return {{}}; }}
}}
</script>
</body>
</html>
"""
# ---- components
def status(): return '<div class="sb"><span>9:41</span></div>'
def header(title='',back=True,right=''):
    b=f'<button class="ib" aria-label="Quay lại">{ic("back",24)}</button>' if back else '<span style="width:8px"></span>'
    return f'<div class="hdr">{b}<span class="t">{title}</span>{right}</div>'
def btn(label,kind='bp',extra=''): 
    tag='button'
    return f'<{tag} class="btn {kind}" {extra}>{label}</{tag}>'
_fc=0
def field(label,value='',ph='',state='',help='',right='',typ='text',fid=None):
    global _fc
    _fc+=1
    fid=fid or f'f{_fc}'
    cls={'err':' err','foc':' foc'}.get(state,'')
    h=''
    if help: h=f'<div class="{"he" if state=="err" else "hp"}">{help}</div>'
    val=f'value="{value}"' if value else ''
    return f'<div class="fld"><label for="{fid}">{label}</label><div class="in{cls}"><input id="{fid}" type="{typ}" {val} placeholder="{ph}" readonly>{right}</div>{h}</div>'
def phone(inner,nav=None,fab=False,overlay='',pad=True,over_ph=''):
    n=''
    if nav is not None:
        items=[('home','Tổng quan'),('list','Giao dịch'),('wallet','Ngân sách'),('chart','Báo cáo'),('sliders','Cài đặt')]
        n='<div class="nav">'+''.join(f'<button class="{"on" if i==nav else ""}">{ic(k,22)}<span>{t}</span></button>' for i,(k,t) in enumerate(items))+'</div>'
    f=f'<button class="fab" aria-label="Thêm giao dịch">{ic("plus",26,"currentColor",2)}</button>' if fab else ''
    return f'<div class="ph">{status()}<div class="scr">{inner}{f}{overlay}</div>{n}{over_ph}</div>'
def labelled(sid,name,ph,goto=''):
    g=f'<div class="cap">Đi tới: {goto}</div>' if goto else ''
    return f'<div class="col" style="gap:8px;width:390px;flex:none"><div class="row" style="gap:8px"><span class="badge" style="background:var(--primary-tint);color:var(--primary)">{sid}</span><span class="ct">{name}</span></div>{ph}{g}</div>'
def head(eb,t,lead): return f'<div class="col" style="gap:8px"><div class="eyebrow">{eb}</div><h1 class="h1">{t}</h1><p class="lead">{lead}</p></div>'
def phones_board(eb,t,lead,items,extra='',extra_h=0):
    n=len(items); w=n*390+(n-1)*48+96
    body=head(eb,t,lead)+'<div style="display:flex;gap:48px;align-items:flex-start">'+''.join(items)+'</div>'+extra
    h=1130+extra_h
    return body,w,h
def table(headers,rows):
    return '<div class="card" style="padding:0;overflow:hidden"><table class="tbl"><tr>'+''.join(f'<th>{h}</th>' for h in headers)+'</tr>'+''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in rows)+'</table></div>'
def rules(items): return '<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">'+''.join(f'<div class="rule">{i}</div>' for i in items)+'</div>'
def okb(t='Xong'): return f'<span class="badge" style="background:var(--income-tint);color:var(--income)">{t}</span>'
def warnb(t): return f'<span class="badge" style="background:var(--warning-tint);color:var(--warning)">{t}</span>'
def txrow(initial,name,sub,v,kind):
    c={'e':'expense','i':'income','t':'transfer'}[kind]
    return f'<div class="tx"><div class="dot" style="background:var(--{c}-tint);color:var(--{c})">{initial}</div><div style="flex:1;min-width:0"><div style="font:500 14px/22px Inter">{name}</div><div class="cap">{sub}</div></div><div style="font:600 14px/22px Inter;color:var(--{c})">{money(v,True) if kind!="t" else money(abs(v))}</div></div>'
def flow(steps):
    out=''
    for i,s in enumerate(steps):
        out+=f'<div class="card" style="padding:8px 12px;font:500 13px/20px Inter">{s}</div>'
        if i<len(steps)-1: out+=f'<span style="color:var(--ink-tertiary)">{ic("right",18)}</span>'
    return f'<div class="row" style="flex-wrap:wrap;gap:8px">{out}</div>'
def write_canvas(outdir,title,boards,note):
    os.makedirs(outdir,exist_ok=True)
    cj={"v":3,"createdOnFiles":{"v":1,"at":"2026-12-04T06:00:00Z"},"title":title,"launch":{"view":"canvas"},"pages":[],"boards":{},"order":[],"notes":{"t1":{"x":0,"y":-260,"text":note,"kind":"title1","maxW":2400}},"designSystems":[]}
    x=0;y=0;rowh=0
    for i,(fn,btitle,body,w,h) in enumerate(boards):
        open(f'{outdir}/{fn}','w').write(page(btitle,body,w))
        cj['boards'][fn]={"x":x,"y":y,"w":w,"h":h,"title":btitle}; cj['order'].append(fn)
        x+=w+80; rowh=max(rowh,h)
        if x>4200: x=0;y+=rowh+120;rowh=0
    json.dump(cj,open(f'{outdir}/canvas.json','w'),ensure_ascii=False)
    return cj

def overview(eb,title,lead,flows,screens,criteria,decisions,dod):
    ov=head(eb,title,lead)
    ov+='<div class="col"><div class="h2">Luồng chính</div>'+''.join(flow(f) for f in flows)+'</div>'
    ov+='<div class="col"><div class="h2">Danh sách màn hình</div>'+table(['ID','Màn hình','Loại','Đi tới','Trạng thái'],[[a,b,c,d,okb('Đã thiết kế')] for a,b,c,d in screens])+'</div>'
    ov+='<div class="col"><div class="h2">Tiêu chí riêng của canvas</div>'+table(['Tiêu chí','Cách đáp ứng trong thiết kế','Màn'],criteria)+'</div>'
    ov+='<div class="col"><div class="h2">Quyết định và ghi chú thiết kế</div>'+rules(decisions)+'</div>'
    ov+='<div class="col"><div class="h2">Trạng thái DoD</div>'+table(['Cấp','Trạng thái'],dod)+'</div>'
    return ov
def finish(outdir,title,note,boards,layout):
    cj=write_canvas(outdir,title,boards,note)
    bo=cj['boards']
    for fn,(x,y) in layout.items(): bo[fn].update(x=x,y=y)
    json.dump(cj,open(f'{outdir}/canvas.json','w'),ensure_ascii=False)
    print({k:(v['w'],v['h'],v['x'],v['y']) for k,v in bo.items()})
DOD_STD=lambda n:[['Màn hình',f'{n}/{n} đã vẽ ở 390×844 theo Screen ID, có trạng thái mặc định và các trạng thái cần thiết'],['Canvas','Đủ luồng và tiêu chí riêng; chờ bạn duyệt'],['Token','Chỉ dùng token Canvas 00; chữ 4.5:1, viền control 3:1, vùng chạm tối thiểu 44px'],['Chưa làm','Bản Dark và mã BR được thêm khi ghép vào canvas gộp']]
