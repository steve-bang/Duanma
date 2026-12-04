from lib3 import *
import re
L=labelled
_c14=open('/home/claude/pfm/c14.py').read()
fp=re.search(r"'fingerprint':'(.*?)',\n",_c14).group(1)
ICON.update({
'fingerprint':fp,
'eyeoff':'<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><path d="m2 2 20 20"/>',
'wifioff':'<path d="M12 20h.01"/><path d="M8.5 16.429a5 5 0 0 1 7 0"/><path d="M5 12.859a10 10 0 0 1 5.17-2.69"/><path d="M19 12.859a10 10 0 0 0-2.007-1.523"/><path d="M2 8.82a15 15 0 0 1 4.177-2.643"/><path d="M22 8.82a15 15 0 0 0-11.288-3.764"/><path d="m2 2 20 20"/>',
'scanface':'<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M9 9h.01"/><path d="M15 9h.01"/>',
'cloudoff':'<path d="m2 2 20 20"/><path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193"/><path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07"/>',
})
H1='font:600 24px/32px Inter;letter-spacing:-0.01em'
def tg(on):
    return f'<span style="width:44px;height:26px;border-radius:13px;background:{"var(--primary)" if on else "var(--border-control)"};position:relative;flex:none;display:inline-block"><i style="position:absolute;top:3px;{"right" if on else "left"}:3px;width:20px;height:20px;border-radius:50%;background:#fff"></i></span>'
def ir(icon,t,sub='',right='',first=False,chev=False,h=56):
    return listrow(ic(icon,20,'var(--ink-secondary)'),t,sub,right,first=first,chev=chev,h=h)
def snack(text,action='',bottom=24,icon='check',col='income'):
    a=f'<span style="font:600 14px/20px Inter;color:var(--primary);padding:12px 4px;min-height:44px;display:flex;align-items:center">{action}</span>' if action else ''
    return f'<div style="position:absolute;left:16px;right:16px;bottom:{bottom}px;background:var(--surface-raised);border:1px solid var(--border-control);border-radius:8px;box-shadow:0 -4px 16px rgba(13,40,69,0.10);padding:4px 8px 4px 14px;display:flex;align-items:center;gap:10px;min-height:52px"><span style="color:var(--{col});display:flex">{ic(icon,20)}</span><span style="flex:1;font:500 14px/20px Inter">{text}</span>{a}</div>'
MASK='<span style="letter-spacing:2px">••••••</span>'
def hdr_home(hidden):
    ib=f'<button class="ib" aria-label="{"Hiện số dư" if hidden else "Ẩn số dư"}" style="color:var(--ink-secondary)">{ic("eyeoff" if hidden else "eye",22)}</button>'
    return f'<div class="hdr" style="padding:0 16px"><div style="flex:1;{H1}">Tổng quan</div>{ib}<span class="pill">{ic("cal",16)}Tháng 12/2026{ic("down",16)}</span></div>'
def balcard(hidden):
    v=f'<div class="amtl">{MASK} ₫</div>' if hidden else '<div class="amtl">248.600.000 ₫</div>'
    s='Số dư đang được ẩn' if hidden else '3 tài khoản'
    return f'<div class="card col pad" style="margin:0 16px;gap:4px"><div class="cap">Tổng số dư</div>{v}<div class="row" style="gap:4px;color:var(--{"ink-secondary" if hidden else "primary"});font:500 13px/20px Inter">{s}</div></div>'
def fc(lbl,val,col,ico):
    return f'<div class="card col" style="gap:4px;flex:1;padding:12px"><div class="row" style="gap:6px;color:var(--{col})">{ic(ico,16,"currentColor",2)}<span class="cap" style="color:var(--ink-secondary)">{lbl}</span></div><div class="ct" style="color:var(--{col});font-size:16px">{val}</div></div>'
def home(hidden):
    m=lambda t: f'{MASK} ₫' if hidden else t
    rows=''
    for i,(ini,n,sub,kind,val) in enumerate([('Ă','Cà phê','Hôm nay · Tiền mặt','e','−45.000 ₫'),('L','Lương tháng 12','01/12 · Techcombank','i','+25.000.000 ₫')]):
        c={'e':'expense','i':'income'}[kind]
        rows+=f'<div class="tx" style="{"border-top:1px solid var(--hairline)" if i else ""}"><div class="dot" style="background:var(--{c}-tint);color:var(--{c})">{ini}</div><div style="flex:1"><div style="font:500 14px/22px Inter">{n}</div><div class="cap">{sub}</div></div><div style="font:600 14px/22px Inter;color:var(--{c})">{MASK if hidden else val}</div></div>'
    return f'<div class="col" style="gap:12px;flex:1;overflow:hidden">{hdr_home(hidden)}{balcard(hidden)}<div class="row" style="gap:12px;padding:0 16px">{fc("Thu",m("25.000.000 ₫"),"income","arrowdown")}{fc("Chi",m("8.450.000 ₫"),"expense","arrowup")}</div><div class="card" style="margin:0 16px;padding:0;overflow:hidden">{rows}</div></div>'
def txl(items):
    out=''
    for i,(ini,n,sub,kind,val,extra) in enumerate(items):
        c={'e':'expense','i':'income'}[kind]
        out+=f'<div class="tx" style="{"border-top:1px solid var(--hairline)" if i else ""}"><div class="dot" style="background:var(--{c}-tint);color:var(--{c})">{ini}</div><div style="flex:1;min-width:0"><div style="font:500 14px/22px Inter">{n}</div><div class="cap">{sub}</div></div><div style="text-align:right"><div style="font:600 14px/22px Inter;color:var(--{c})">{val}</div>{extra}</div></div>'
    return f'<div class="card" style="margin:0 16px;padding:0;overflow:hidden">{out}</div>'
def listhdr(): return f'<div class="hdr" style="padding:0 16px"><div style="flex:1;{H1}">Giao dịch</div><button class="ib" aria-label="Tìm kiếm">{ic("search",22)}</button></div>'
def sbanner(kind,t,sub='',action=''):
    col={'w':'warning','e':'error','i':'primary'}[kind]; bg={'w':'warning-tint','e':'error-tint','i':'primary-tint'}[kind]; ico={'w':'wifioff','e':'alert','i':'info'}[kind]
    a=f'<div style="font:600 13px/20px Inter;color:var(--{col});padding-top:4px">{action}</div>' if action else ''
    return f'<div style="margin:0 16px;display:flex;gap:10px;align-items:flex-start;background:var(--{bg});border:1px solid var(--{col});color:var(--{col});border-radius:8px;padding:12px">{ic(ico,20)}<div style="flex:1"><div style="font:600 14px/20px Inter">{t}</div>{f"<div style=\'font:400 13px/20px Inter\'>{sub}</div>" if sub else ""}{a}</div></div>'
def rowpend(): return f'<div class="row" style="gap:4px;justify-content:flex-end;color:var(--warning)">{ic("clock",12)}<span class="cap" style="color:var(--warning)">Chờ đồng bộ</span></div>'
def rowfail(): return f'<div class="row" style="gap:4px;justify-content:flex-end;color:var(--error)">{ic("alert",12)}<span class="cap" style="color:var(--error)">Chưa đồng bộ</span></div>'
BASE_ROWS=[('Ă','Cà phê','Hôm nay · Tiền mặt','e','−45.000 ₫',''),('L','Lương tháng 12','01/12 · Techcombank','i','+25.000.000 ₫',''),('T','Tiền điện','30/11 · Techcombank','e','−650.000 ₫','')]
# SEC-01..04
s1=phone(home(True),nav=0,fab=True)
s2=phone(f'<div class="col" style="gap:12px;flex:1">{header("Quyền riêng tư",True)}<div class="pad cap" style="padding-top:4px;font-weight:500">Hiển thị</div>{lcard(ir("eyeoff","Ẩn số dư khi mở app","Hiện lại bằng biểu tượng mắt ở Tổng quan",tg(True),first=True,h=64)+ir("shield","Che nội dung khi chuyển ứng dụng","Màn hình chuyển ứng dụng chỉ hiện logo",tg(True),h=64)+ir("bell","Ẩn số tiền trong thông báo","Thông báo chỉ nêu có giao dịch mới",tg(False),h=64))}<div class="pad cap">Giá trị mặc định lấy từ cấu hình. Bạn có thể đổi tại đây bất cứ lúc nào.</div></div>')
s3=phone(f'<div class="col" style="flex:1;align-items:center;justify-content:center;gap:12px">{logo_ph if False else ""}<div style="width:64px;height:64px;border-radius:12px;background:var(--primary);color:var(--on-primary);display:flex;align-items:center;justify-content:center;font:600 26px/1 Inter">P</div><div class="ct">Nội dung đã được ẩn</div><div class="cap" style="max-width:240px;text-align:center">Số dư và giao dịch không hiện khi bạn chuyển sang ứng dụng khác.</div></div>',pad=False)
s4=phone(ghostscr(home(False),.45),over_ph=sheetov('Mở app nhanh hơn với Face ID',f'<div class="col" style="align-items:center;gap:8px;padding:8px 0"><div class="dot" style="width:56px;height:56px;background:var(--primary-tint);color:var(--primary)">{ic("scanface",28)}</div><div class="sec" style="text-align:center">Dùng Face ID hoặc vân tay (tùy thiết bị) thay cho nhập mật khẩu mỗi lần mở app.</div></div>{btn("Bật Face ID","bp")}{btn("Để sau","bs")}<div class="cap" style="text-align:center">Bạn có thể đổi trong Cài đặt, Bảo mật.</div>'))
# RES-01..04
r1=phone(f'<div class="col" style="gap:12px;flex:1;overflow:hidden">{listhdr()}{sbanner("w","Bạn đang ngoại tuyến","Đang hiển thị dữ liệu lưu lúc 10:42. Bạn vẫn thêm được giao dịch, app sẽ đồng bộ khi có mạng.")}{txl(BASE_ROWS)}</div>',nav=1,fab=True)
r2=phone(f'<div class="col" style="gap:12px;flex:1;overflow:hidden">{listhdr()}{txl([("C","Cơm trưa","Vừa xong · Tiền mặt","e","−55.000 ₫",rowpend())]+BASE_ROWS)}</div>',nav=1,over_ph=snack("Đã lưu trên máy. Sẽ đồng bộ khi có mạng.","",bottom=88,icon="cloudoff",col="warning"))
r3=phone(f'<div class="col" style="gap:12px;flex:1">{listhdr()}<div class="card col" style="margin:48px 16px 0;align-items:center;text-align:center;gap:8px;padding:24px"><div class="dot" style="background:var(--error-tint);color:var(--error)">{ic("alert",20)}</div><div class="ct">Không tải được giao dịch</div><div class="sec">Kiểm tra kết nối rồi thử lại. Dữ liệu của bạn vẫn an toàn.</div><div style="width:100%;margin-top:8px">{btn("Thử lại","bp","style=\'height:44px\'")}</div><div style="width:100%">{btn("Xem dữ liệu đã lưu","bs","style=\'height:44px\'")}</div></div></div>',nav=1)
sk=lambda w1,w2: f'<div style="display:flex;gap:12px;align-items:center;padding:10px 16px;min-height:60px"><div class="dot" style="background:var(--muted)"></div><div style="flex:1"><div style="height:12px;width:{w1}%;background:var(--muted);border-radius:4px;margin-bottom:8px"></div><div style="height:10px;width:{w2}%;background:var(--muted);border-radius:4px"></div></div><div style="height:12px;width:56px;background:var(--muted);border-radius:4px"></div></div>'
r3b=phone(f'<div class="col" style="gap:12px;flex:1">{listhdr()}<div class="card" style="margin:0 16px;padding:0;overflow:hidden">{sk(55,35)}{sk(70,40)}{sk(45,30)}{sk(60,38)}{sk(50,32)}</div></div>',nav=1)
r4=phone(f'<div class="col" style="gap:12px;flex:1;overflow:hidden">{listhdr()}{txl(BASE_ROWS[1:])}</div>',nav=1,over_ph=snack("Đã xóa giao dịch “Cà phê”","Hoàn tác",bottom=88,icon="trash",col="ink-secondary"))
# board C
s5=phone(f'<div class="col" style="flex:1;align-items:center;gap:12px;padding:64px 24px 0"><div class="dot" style="width:64px;height:64px;background:var(--error-tint);color:var(--error)">{ic("scanface",32)}</div><div class="ct" style="font-size:18px">Không nhận diện được khuôn mặt</div><div class="sec" style="text-align:center">Còn 2 lần thử. Sau đó bạn cần nhập mã PIN.</div><div style="flex:1"></div><div class="col" style="gap:8px;width:100%;padding-bottom:16px">{btn("Thử lại Face ID","bp")}{btn("Dùng mã PIN","bs")}</div></div>')
r5=phone(f'<div class="col" style="gap:12px;flex:1;overflow:hidden">{listhdr()}{sbanner("e","2 thay đổi chưa đồng bộ","Một thay đổi bị từ chối. Chạm để xem và xử lý.","Xem chi tiết")}{txl([("C","Cơm trưa","Vừa xong · Tiền mặt","e","−55.000 ₫",rowfail())]+BASE_ROWS)}</div>',nav=1)
def pend(ini,n,sub,why,col):
    return f'<div style="padding:12px 16px;display:flex;flex-direction:column;gap:6px;border-top:1px solid var(--hairline)"><div class="row" style="justify-content:space-between"><span style="font:500 14px/22px Inter">{n}</span>{badge(why[0],col)}</div><div class="cap">{sub}</div><div class="sec">{why[1]}</div></div>'
r6=phone(f'<div class="col" style="gap:12px;flex:1">{header("Chưa đồng bộ",True)}{sbanner("i","Đang có mạng","Thay đổi sẽ tự gửi lại. Bạn cũng có thể gửi ngay.")}<div class="card" style="margin:0 16px;padding:0;overflow:hidden">{pend("C","Thêm: Cơm trưa −55.000 ₫","Tạo lúc 11:58 · Tiền mặt",("Bị từ chối","Danh mục “Ăn ngoài” đã bị lưu trữ trên thiết bị khác. Chọn danh mục khác để gửi lại."),"err").replace("border-top:1px solid var(--hairline)","")}{pend("T","Sửa: Tiền điện","Sửa lúc 11:40 · Techcombank",("Đang chờ","Sẽ gửi khi có mạng ổn định."),"warn")}</div><div style="flex:1"></div><div class="pad col" style="gap:8px;padding-bottom:16px">{btn("Gửi lại tất cả","bp")}{btn("Sửa mục bị từ chối","bs")}</div></div>')
r7=phone(ghostscr(txl(BASE_ROWS[1:]),.4),over_ph=dlg('Không thể hoàn tác','Giao dịch này đã được đồng bộ và chỉnh sửa trên thiết bị khác. Bạn có thể nhập lại thủ công nếu cần.',[('Nhập lại giao dịch','bp'),('Đóng','bs')],'undo','error'))
defs=[('A.dc.html','15.1 Quyền riêng tư, Face ID, Che nội dung','Security & Resilience','Ẩn số dư, thiết lập quyền riêng tư, màn che khi chuyển ứng dụng và gợi ý bật Face ID.',[L('SEC-01','Tổng quan khi ẩn số dư',s1,'Chạm mắt để hiện'),L('SEC-02','Quyền riêng tư',s2,'SET-03'),L('SEC-03','Màn che khi chuyển app',s3,'Mở lại, AUTH-07'),L('SEC-04','Gợi ý bật Face ID',s4,'SET-05')],0),
('B.dc.html','15.2 Ngoại tuyến, Tải lỗi, Hoàn tác','Security & Resilience','Danh sách giao dịch khi mất mạng, khi đang tải, khi lỗi tải và hoàn tác sau khi xóa.',[L('RES-01','Ngoại tuyến',r1,'RES-02'),L('RES-02','Đã lưu trên máy',r2,'RES-05 nếu lỗi'),L('RES-03a','Đang tải',r3b,'RES-03b'),L('RES-03b','Lỗi tải, thử lại',r3,'RES-01')],0),
('C.dc.html','15.3 Hoàn tác, Đồng bộ lỗi, Face ID thất bại','Security & Resilience','Hoàn tác, thay đổi chưa đồng bộ và Face ID thất bại.',[L('RES-04','Hoàn tác sau khi xóa',r4,'RES-07 nếu quá hạn'),L('RES-05','Có thay đổi chưa đồng bộ',r5,'RES-06'),L('RES-06','Chi tiết chưa đồng bộ',r6,'TXN-02'),L('RES-07','Không thể hoàn tác',r7,'TXN-01'),L('SEC-05','Face ID thất bại',s5,'AUTH-07')],0)]
screens=[('SEC-01','Tổng quan khi ẩn số dư','Chính','Hiện lại bằng biểu tượng mắt'),('SEC-02','Quyền riêng tư','Con','SET-03'),('SEC-03','Màn che khi chuyển app','State','AUTH-07'),('SEC-04','Gợi ý bật Face ID','Dialog','SET-05'),('SEC-05','Face ID thất bại','State','AUTH-07'),('RES-01','Ngoại tuyến','State','RES-02'),('RES-02','Đã lưu trên máy (chờ đồng bộ)','State','RES-05'),('RES-03','Đang tải và lỗi tải','State','RES-01'),('RES-04','Hoàn tác sau khi xóa','Snackbar','RES-07'),('RES-05','Thay đổi chưa đồng bộ','State','RES-06'),('RES-06','Chi tiết chưa đồng bộ','Con','TXN-02'),('RES-07','Không thể hoàn tác','Dialog','TXN-01')]
flows_=[['HOME-01','SEC-01 Ẩn số dư','Chạm mắt để hiện'],['AUTH-03','Đăng nhập lần đầu','SEC-04 Bật Face ID','SET-05'],['Mất mạng','RES-01','RES-02 Chờ đồng bộ','Có mạng, đồng bộ xong'],['RES-02','Bị từ chối','RES-05','RES-06','Gửi lại']]
crit=[['Số dư ẩn nhưng vẫn dùng được','Chỉ che số, giữ nguyên bố cục; luôn có nút mắt để hiện lại','SEC-01'],['Mất mạng không mất dữ liệu','Giao dịch lưu trên máy, hiện nhãn Chờ đồng bộ, không chặn thao tác','RES-01, 02'],['Lỗi luôn có hướng xử lý','Mọi trạng thái lỗi có nút Thử lại hoặc sửa mục bị từ chối','RES-03, 05, 06'],['Hoàn tác tức thì','Snackbar có nút Hoàn tác; quá hạn thì giải thích lý do','RES-04, 07']]
dec=['Thời gian hiện Snackbar hoàn tác, số lần thử Face ID, thời gian lưu dữ liệu ngoại tuyến đều là giá trị cấu hình.','Mặc định ẩn số dư và che nội dung khi chuyển app lấy từ cấu hình, người dùng đổi được tại SEC-02.','Khi đồng bộ bị từ chối, app không tự sửa dữ liệu mà hỏi người dùng (RES-06).','Hoàn tác chỉ khả dụng khi giao dịch chưa bị thay đổi ở nơi khác.']
canvas_build('15','Bảo mật hiển thị và Khả năng phục hồi','/home/claude/pfm/out15',('5','12 màn bổ sung sau review: quyền riêng tư, ngoại tuyến, lỗi, hoàn tác, đồng bộ.'),defs,screens,flows_,crit,dec,'',ov_h=2100)
