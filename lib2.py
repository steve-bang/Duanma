from lib import *
import lib
ICON.update({
'utensils':'<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
'car':'<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2"/><circle cx="7" cy="17" r="2"/><path d="M9 17h6"/><circle cx="17" cy="17" r="2"/>',
'bag':'<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
'more':'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
'morev':'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
'briefcase':'<path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/>',
'gift':'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
'search':'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
'filter':'<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
'trash':'<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
'pencil':'<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/>',
'clock':'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
'archive':'<rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M10 12h4"/>',
'swap':'<path d="M8 3 4 7l4 4"/><path d="M4 7h16"/><path d="m16 21 4-4-4-4"/><path d="M20 17H4"/>',
'undo':'<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
'info':'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
'bell':'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
'crown':'<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/><path d="M5 21h14"/>',
'receipt':'<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/>',
'home2':'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
})
CATS={'Ăn uống':('utensils',CAT[0]),'Di chuyển':('car',CAT[1]),'Nhà ở':('home2',CAT[2]),'Mua sắm':('bag',CAT[3]),'Khác':('more',CAT[4]),'Lương':('briefcase',CAT[1]),'Thưởng':('gift',CAT[3])}
def tile(name,size=40):
    k,c=CATS[name]
    return f'<div class="dot" style="width:{size}px;height:{size}px;background:{c};color:#fff">{ic(k,20,"#fff",1.9)}</div>'
def tile_k(kind,size=40):
    k={'t':('swap','transfer'),'f':('receipt','expense'),'r':('undo','income'),'a':('sliders','transfer'),'d':('landmark','transfer')}[kind]
    return f'<div class="dot" style="width:{size}px;height:{size}px;background:var(--{k[1]}-tint);color:var(--{k[1]})">{ic(k[0],20)}</div>'
def acct_tile(k,size=40): return f'<div class="dot" style="width:{size}px;height:{size}px;background:var(--primary-tint);color:var(--primary)">{ic(k,20)}</div>'
def seg(tabs,on=0,pad=True):
    return '<div style="display:flex;border-bottom:1px solid var(--hairline);'+('padding:0 16px' if pad else '')+'">'+''.join(f'<div style="padding:10px 16px;font:{"600" if i==on else "500"} 14px/20px Inter;color:var(--{"primary" if i==on else "ink-secondary"});{"border-bottom:2px solid var(--primary)" if i==on else ""}">{t}</div>' for i,t in enumerate(tabs))+'</div>'
def listrow(left,title,sub='',right='',first=False,chev=False,h=60):
    r=f'<div style="text-align:right">{right}</div>' if right else ''
    c=f'<span style="color:var(--ink-tertiary)">{ic("right",18)}</span>' if chev else ''
    return f'<div style="display:flex;gap:12px;align-items:center;padding:10px 16px;min-height:{h}px;{"" if first else "border-top:1px solid var(--hairline)"}">{left}<div style="flex:1;min-width:0"><div style="font:500 14px/22px Inter">{title}</div>{f"<div class=cap>{sub}</div>" if sub else ""}</div>{r}{c}</div>'
def lcard(rows,m=True): return f'<div class="card" style="{"margin:0 16px;" if m else ""}padding:0;overflow:hidden">{rows}</div>'
def amt(v,kind,sign=True):
    c={'e':'expense','i':'income','t':'transfer'}[kind]
    return f'<div style="font:600 14px/22px Inter;color:var(--{c})">{money(v,sign) if kind!="t" else money(abs(v))}</div>'
def kvrows(items):
    return lcard(''.join(f'<div style="display:flex;justify-content:space-between;gap:12px;padding:12px 16px;{"" if i==0 else "border-top:1px solid var(--hairline)"}"><span class="sec">{k}</span><span style="font:500 14px/22px Inter;text-align:right">{v}</span></div>' for i,(k,v) in enumerate(items)))
def banner(kind,text,icon=None):
    col={'w':'warning','e':'error','i':'primary','s':'income'}[kind]
    ico=icon or {'w':'alert','e':'alert','i':'info','s':'check'}[kind]
    bg={'w':'warning-tint','e':'error-tint','i':'primary-tint','s':'income-tint'}[kind]
    return f'<div style="margin:0 16px;display:flex;gap:8px;align-items:flex-start;background:var(--{bg});border:1px solid var(--{col});color:var(--{col});border-radius:8px;padding:12px;font:500 13px/20px Inter">{ic(ico,18)}<span style="flex:1">{text}</span></div>'
def dlg(title,text,actions,icon=None,col='primary'):
    ico=f'<div class="dot" style="background:var(--{col}-tint);color:var(--{col});margin-bottom:4px">{ic(icon,20)}</div>' if icon else ''
    a=''.join(btn(l,k,"style='height:44px'") for l,k in actions)
    return f'<div class="dim"><div class="dlg">{ico}<div class="ct" style="font-size:18px;line-height:26px">{title}</div><div class="sec" style="font-size:14px;line-height:22px">{text}</div><div class="col" style="gap:8px;margin-top:4px">{a}</div></div></div>'
def sheetov(title,body,sub=''):
    return f'<div class="dim" style="padding:0"></div><div class="sheet"><div class="grab"></div><div class="ct" style="font-size:18px">{title}</div>{f"<div class=sec>{sub}</div>" if sub else ""}{body}</div>'
def optrow(label,on=False,sub='',left=''):
    return f'<div style="display:flex;align-items:center;gap:12px;min-height:48px;padding:6px 12px;border-radius:6px;{"background:var(--primary-tint);color:var(--primary);font-weight:600" if on else ""}">{left}<span style="flex:1"><span class="bd" style="{"font-weight:600" if on else ""}">{label}</span>{f"<div class=cap>{sub}</div>" if sub else ""}</span>{ic("check",20,"currentColor",2.2) if on else ""}</div>'
def ghostscr(inner,op=.5): return f'<div class="col" style="gap:12px;flex:1;opacity:{op}">{inner}</div>'
def amtblock(label,val,col='expense',ph=False,err='',unit='₫'):
    c=f'var(--{col})' if not ph else 'var(--ink-disabled)'
    e=f'<div class="he" style="font:400 12px/18px Inter;color:var(--error)">{err}</div>' if err else ''
    return f'<div class="pad col" style="gap:4px;padding-top:8px"><label class="cap" style="font:500 13px/20px Inter;color:var(--ink)">{label}</label><div style="display:flex;align-items:baseline;gap:8px;border-bottom:2px solid {"var(--error)" if err else "var(--primary)"};padding-bottom:4px"><span class="amtl" style="color:{c}">{val}</span><span class="sec" style="font-size:20px">{unit}</span></div>{e}</div>'
def frow(icon,label,value,ph=False,first=False,err=''):
    col='var(--ink-tertiary)' if ph else 'var(--ink)'
    return f'<div style="display:flex;gap:12px;align-items:center;padding:8px 16px;min-height:56px;{"" if first else "border-top:1px solid var(--hairline)"}"><span style="color:var(--ink-secondary)">{ic(icon,20)}</span><div style="flex:1;min-width:0"><div class="cap">{label}</div><div style="font:500 14px/22px Inter;color:{col}">{value}</div></div><span style="color:var(--ink-tertiary)">{ic("right",18)}</span></div>'
def cta(label,kind='bp',second=''):
    return f'<div style="flex:1"></div><div class="pad col" style="padding-bottom:16px;gap:8px;padding-top:8px;background:var(--canvas)">{btn(label,kind)}{second}</div>'
def search_in(ph,val=''):
    return f'<div style="margin:0 16px;height:44px;border:1px solid var(--border-control);border-radius:6px;background:var(--surface);display:flex;align-items:center;gap:8px;padding:0 12px;color:var(--ink-secondary)">{ic("search",18)}<span class="bd" style="color:{"var(--ink)" if val else "var(--ink-tertiary)"}">{val or ph}</span></div>'
def dayhead(t,sub=''): return f'<div style="display:flex;justify-content:space-between;padding:8px 16px 4px;font:500 12px/18px Inter;color:var(--ink-secondary)"><span>{t}</span><span>{sub}</span></div>'
def scrhead(t,right=''): return f'<div class="hdr" style="padding:0 16px"><div style="flex:1;font:600 24px/32px Inter;letter-spacing:-0.01em">{t}</div>{right}</div>'
def ibtn(n,label): return f'<button class="ib" aria-label="{label}">{ic(n,22)}</button>'
def canvas_build(num,name,outdir,eb,boards_def,screens,flows_,criteria,decisions,note,layout_h=None,ov_h=2000):
    boards=[]
    ov=overview(f'Canvas {num} · Đợt {eb[0]} · Giai đoạn {eb[2] if len(eb)>2 else 1}',name,eb[1],flows_,screens,criteria,decisions,DOD_STD(len(screens)))
    boards.append(('Main.dc.html',f'{num}.0 Tổng quan và luồng',ov,1200,ov_h))
    lay={'Main.dc.html':(0,0)}; y=0
    for i,(fn,t,e,ls,items,xh) in enumerate(boards_def):
        b,w,hh=phones_board(f'Canvas {num} · '+e,t.split(' ',1)[1],ls,items,extra_h=xh); boards.append((fn,t,b,w,hh)); lay[fn]=(1280,y); y+=hh+230
    finish(outdir,f'PFM Mobile – Canvas {num} {name}',f'Canvas {num} – {name} · Đợt {eb[0]}',boards,lay)
