from lib2 import *
def fld(label,value='',ph='',help='',err='',right=''):
    return f'<div class="pad">{field(label,value,ph,"err" if err else "",err or help,right)}</div>'
def money_in(label,value,ph='0',help='',err=''): return fld(label,value,ph,help,err,'<span class="sec">₫</span>')
def empty(icon,t,d,cta_l=None,mt=48,sub=None):
    c=f'<div style="width:100%">{btn(cta_l,"bp","style=\'height:44px\'")}</div>' if cta_l else ''
    s=f'<div style="width:100%">{btn(sub,"bs","style=\'height:44px\'")}</div>' if sub else ''
    return f'<div class="card col" style="margin:{mt}px 16px 0;align-items:center;text-align:center;gap:8px;padding:24px"><div class="dot" style="background:var(--primary-tint);color:var(--primary)">{ic(icon,20)}</div><div class="ct">{t}</div><div class="sec">{d}</div>{c}{s}</div>'
def formscr(title,body,cta_l='Lưu',secondary='',off=False,right='',gap=16):
    sec=f'<div style="margin-top:8px">{secondary}</div>' if secondary else ''
    return f'<div class="col" style="gap:{gap}px;flex:1;overflow:hidden">{header(title,True,right)}{body}<div style="flex:1"></div><div class="pad col" style="padding-bottom:16px;gap:8px">{btn(cta_l,"bx" if off else "bp")}{secondary}</div></div>'
def bigval(label,val,sub='',col='ink',cap=''):
    return f'<div class="col" style="align-items:center;gap:4px;padding:8px 16px"><div class="sec">{label}</div><div class="amtl" style="color:var(--{col})">{val}</div>{f"<div class=cap>{sub}</div>" if sub else ""}</div>'
def timeline(events):
    out=''
    for i,(t,d,w) in enumerate(events):
        out+=f'<div style="display:flex;gap:12px;padding:12px 16px;{"" if i==0 else "border-top:1px solid var(--hairline)"}"><div style="padding-top:6px"><i style="display:block;width:10px;height:10px;border-radius:50%;background:var(--primary)"></i></div><div style="flex:1"><div style="font:500 14px/22px Inter">{t}</div><div class="sec">{d}</div><div class="cap">{w}</div></div></div>'
    return lcard(out)
def hbars(items,w=None):
    out=''
    for i,(n,v,c,p) in enumerate(items):
        out+=f'<div style="padding:10px 16px;{"" if i==0 else "border-top:1px solid var(--hairline)"}"><div class="row" style="justify-content:space-between"><span class="row" style="gap:8px"><i style="width:10px;height:10px;border-radius:3px;background:{c}"></i><span class="bd">{n}</span></span><span class="ct" style="font-weight:500">{v}</span></div><div class="prog" style="margin-top:6px;height:8px"><i style="width:{p}%;background:{c}"></i></div></div>'
    return lcard(out)
def line(pts,w=326,h=120,col='var(--primary)',labels=None):
    mx=max(pts); mn=min(pts); rng=(mx-mn) or 1
    xs=[8+i*(w-16)/(len(pts)-1) for i in range(len(pts))]
    ys=[h-16-(p-mn)/rng*(h-32) for p in pts]
    d=' '.join(f'{x:.1f},{y:.1f}' for x,y in zip(xs,ys))
    area=f'8,{h-8} '+d+f' {w-8},{h-8}'
    dots=''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="3.5" style="fill:var(--surface);stroke:{col};stroke-width:2"/>' for x,y in zip(xs,ys))
    lab=''
    if labels: lab='<div class="row" style="justify-content:space-between;padding:0 4px">'+''.join(f'<span class="cap">{l}</span>' for l in labels)+'</div>'
    return f'<div class="col" style="gap:4px"><svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="Biểu đồ đường"><polygon points="{area}" style="fill:var(--primary-tint)"/><polyline points="{d}" style="fill:none;stroke:{col};stroke-width:2.5;stroke-linejoin:round;stroke-linecap:round"/>{dots}</svg>{lab}</div>'
def vbars(groups,w=326,h=140,labels=None):
    mx=max(max(a,b) for a,b in groups)
    n=len(groups); gw=(w-16)/n; bw=min(18,(gw-10)/2)
    out=''
    for i,(a,b) in enumerate(groups):
        x0=8+i*gw+gw/2-bw-1
        ha=a/mx*(h-24); hb=b/mx*(h-24)
        out+=f'<rect x="{x0:.1f}" y="{h-ha:.1f}" width="{bw}" height="{ha:.1f}" rx="2" style="fill:var(--income-fill)"/><rect x="{x0+bw+2:.1f}" y="{h-hb:.1f}" width="{bw}" height="{hb:.1f}" rx="2" style="fill:var(--expense)"/>'
    lab='<div class="row" style="justify-content:space-around">'+''.join(f'<span class="cap">{l}</span>' for l in (labels or []))+'</div>' if labels else ''
    leg='<div class="row" style="gap:16px"><span class="row cap" style="gap:6px"><i style="width:10px;height:10px;border-radius:2px;background:var(--income-fill)"></i>Thu</span><span class="row cap" style="gap:6px"><i style="width:10px;height:10px;border-radius:2px;background:var(--expense)"></i>Chi</span></div>'
    return f'<div class="col" style="gap:6px">{leg}<svg width="{w}" height="{h}" viewBox="0 0 {w} {h}" role="img" aria-label="Biểu đồ cột thu chi">{out}</svg>{lab}</div>'
def ccard(inner,t='',sub=''):
    h=f'<div class="row" style="justify-content:space-between"><span class="ct">{t}</span><span class="cap">{sub}</span></div>' if t else ''
    return f'<div class="card col" style="margin:0 16px;gap:8px">{h}{inner}</div>'
def dtable(headers,rows):
    return lcard('<table class="tbl"><tr>'+''.join(f'<th style="{"text-align:right" if j>0 else ""}">{h}</th>' for j,h in enumerate(headers))+'</tr>'+''.join('<tr>'+''.join(f'<td style="{"text-align:right" if j>0 else ""}">{c}</td>' for j,c in enumerate(r))+'</tr>' for r in rows)+'</table>')
def periodpill2(t='Tháng 12/2026'): return f'<span class="pill">{ic("cal",16)}{t}{ic("down",16)}</span>'
def filterbar(t='Tháng 12/2026',f='Tất cả tài khoản'): return f'<div class="row" style="padding:0 16px;gap:8px">{periodpill2(t)}<span class="pill">{ic("filter",16)}{f}</span></div>'
def badge(t,k='muted'):
    c={'muted':('muted','ink-secondary'),'ok':('income-tint','income'),'warn':('warning-tint','warning'),'err':('error-tint','error'),'pri':('primary-tint','primary')}[k]
    return f'<span class="badge" style="background:var(--{c[0]});color:var(--{c[1]})">{t}</span>'
