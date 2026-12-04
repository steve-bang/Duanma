from lib import *
eye=f'<span style="color:var(--ink-secondary)">{ic("eye",20)}</span>'
def logo(s=56):
    return f'<div style="width:{s}px;height:{s}px;border-radius:8px;background:var(--primary);color:var(--on-primary);display:flex;align-items:center;justify-content:center;font:600 {int(s*0.4)}px/1 Inter">P</div>'
H1='font:600 24px/32px Inter;letter-spacing:-0.01em'
# AUTH-01
a01=phone(f'''<div class="pad" style="flex:1;display:flex;flex-direction:column;padding-top:32px;gap:24px">
{logo()}
<div class="col" style="gap:8px"><div style="font:600 32px/40px Inter;letter-spacing:-0.015em">Biết tiền của bạn đang đi đâu</div><div class="bd" style="color:var(--ink-secondary)">Ghi thu chi, đặt ngân sách và theo dõi tài sản trong một ứng dụng.</div></div>
<div class="card col" style="gap:12px;margin-top:8px"><div class="cap">Tổng số dư</div><div class="amt">12.450.000 ₫</div><div class="prog"><i style="width:62%;background:var(--primary)"></i></div><div class="row" style="justify-content:space-between"><span class="sec" style="color:var(--income)">+25.000.000 ₫</span><span class="sec" style="color:var(--expense)">−8.450.000 ₫</span></div></div>
<div class="row" style="gap:8px;justify-content:center;color:var(--ink-secondary)">{ic("shield",16,"var(--ink-secondary)")}<span class="cap">Dữ liệu được mã hóa. Bạn có thể khóa app bằng Face ID hoặc vân tay.</span></div>
<div style="flex:1"></div>
<div class="col" style="gap:12px">{btn("Tạo tài khoản")}{btn("Tôi đã có tài khoản","bs")}<div class="cap" style="text-align:center;padding-bottom:16px">Bằng việc tiếp tục, bạn đồng ý với Điều khoản và Chính sách quyền riêng tư.</div></div>
</div>''')
# AUTH-02
a02=phone(f'''{header("",True)}<div class="pad col" style="gap:16px;flex:1">
<div class="col" style="gap:4px"><div style="{H1}">Tạo tài khoản</div><div class="sec">Mất chưa tới 1 phút.</div></div>
{field("Tên hiển thị (không bắt buộc)","","Ví dụ: Sang")}
{field("Email","","ten@email.com")}
{field("Mật khẩu","","Tối thiểu 8 ký tự",help="Dùng ít nhất 8 ký tự, gồm chữ và số.",right=eye,typ="password")}
<div class="chk"><span class="cb on">{ic("check",14,"currentColor",2.5)}</span><span>Tôi đồng ý với Điều khoản và Chính sách quyền riêng tư</span></div>
<div style="flex:1"></div>
{btn("Tiếp tục")}<div class="row" style="justify-content:center;padding-bottom:16px"><span class="sec">Đã có tài khoản?</span><span class="ct" style="color:var(--primary)">Đăng nhập</span></div>
</div>''')
# AUTH-03
a03=phone(f'''{header("",True)}<div class="pad col" style="gap:16px;flex:1">
<div class="col" style="gap:4px"><div style="{H1}">Đăng nhập</div><div class="sec">Chào mừng bạn quay lại.</div></div>
{field("Email","sang@email.com")}
{field("Mật khẩu","••••••••","",right=eye,typ="password")}
<div style="display:flex;justify-content:flex-end"><span class="ct" style="color:var(--primary);font-size:14px">Quên mật khẩu?</span></div>
<div style="flex:1"></div>
{btn("Đăng nhập")}<div class="row" style="justify-content:center;padding-bottom:16px"><span class="sec">Chưa có tài khoản?</span><span class="ct" style="color:var(--primary)">Tạo tài khoản</span></div>
</div>''')
bn=lambda msg,kind='error': f'<div style="display:flex;gap:8px;align-items:flex-start;background:var(--{kind}-tint);border:1px solid var(--{kind});color:var(--{kind});border-radius:8px;padding:12px;font:500 13px/20px Inter">{ic("alert",18)}<span>{msg}</span></div>'
a10a=phone(f'''{header("",True)}<div class="pad col" style="gap:16px;flex:1">
<div class="col" style="gap:4px"><div style="{H1}">Đăng nhập</div></div>
{bn("Email hoặc mật khẩu chưa đúng. Còn 2 lần thử trước khi tạm khóa.")}
{field("Email","sang@email.com",state="err")}
{field("Mật khẩu","••••••••","",state="err",right=eye,typ="password")}
<div style="display:flex;justify-content:flex-end"><span class="ct" style="color:var(--primary);font-size:14px">Quên mật khẩu?</span></div>
<div style="flex:1"></div>{btn("Đăng nhập")}<div style="height:16px"></div></div>''')
a10b=phone(f'''{header("",True)}<div class="pad col" style="gap:16px;flex:1">
<div class="col" style="gap:4px"><div style="{H1}">Đăng nhập</div></div>
{bn("Tạm khóa đăng nhập do nhập sai nhiều lần. Thử lại sau 14:32, hoặc đặt lại mật khẩu.","warning")}
{field("Email","sang@email.com")}
{field("Mật khẩu","","")}
<div style="display:flex;justify-content:flex-end"><span class="ct" style="color:var(--primary);font-size:14px">Đặt lại mật khẩu</span></div>
<div style="flex:1"></div>{btn("Thử lại sau 14:32","bx","disabled")}<div style="height:16px"></div></div>''')
a04=phone(f'''{header("",True)}<div class="pad col" style="gap:20px;flex:1">
<div class="col" style="gap:8px"><div style="{H1}">Xác minh tài khoản</div><div class="sec">Nhập mã 6 số đã gửi tới <b style="color:var(--ink)">s***@email.com</b>.</div></div>
<div class="otp"><div>4</div><div>8</div><div>2</div><div>9</div><div style="border:2px solid var(--primary)"></div><div></div></div>
<div class="sec">Gửi lại mã sau <b style="color:var(--ink)">00:42</b></div>
<div style="flex:1"></div>{btn("Xác minh")}<div class="row" style="justify-content:center;padding-bottom:16px"><span class="ct" style="color:var(--primary);font-size:14px">Đổi email</span></div></div>''')
a05=phone(f'''{header("",True)}<div class="pad col" style="gap:16px;flex:1">
<div class="col" style="gap:8px"><div style="{H1}">Quên mật khẩu</div><div class="sec">Nhập email của bạn. Nếu email có trong hệ thống, chúng tôi sẽ gửi mã xác minh.</div></div>
{field("Email","","ten@email.com",state="foc")}
<div style="flex:1"></div>{btn("Gửi mã")}<div style="height:16px"></div></div>''')
rl=lambda t,ok: f'<div class="fl"><span style="color:var(--{"income" if ok else "ink-tertiary"})">{ic("check" if ok else "x",16,"currentColor",2)}</span><span class="sec" style="color:var(--{"ink" if ok else "ink-secondary"})">{t}</span></div>'
a06=phone(f'''{header("",True)}<div class="pad col" style="gap:16px;flex:1">
<div class="col" style="gap:8px"><div style="{H1}">Đặt mật khẩu mới</div><div class="sec">Mã xác minh còn hiệu lực trong 09:12.</div></div>
{field("Mật khẩu mới","••••••••••","",state="foc",right=eye,typ="password")}
<div class="col" style="gap:6px">{rl("Ít nhất 8 ký tự",1)}{rl("Có chữ và số",1)}{rl("Khác mật khẩu gần đây",0)}</div>
{field("Nhập lại mật khẩu","","",typ="password")}
<div style="flex:1"></div>{btn("Đặt lại mật khẩu")}<div style="height:16px"></div></div>''')
keys=[str(i) for i in (1,2,3,4,5,6,7,8,9)]
kp=''.join(f'<div class="key">{k}</div>' for k in keys)+f'<div class="key" style="border:0;background:transparent;font-size:14px;color:var(--primary)">Face ID</div><div class="key">0</div><div class="key" style="border:0;background:transparent">{ic("backspace",26)}</div>'
a07=phone(f'''<div class="pad col" style="gap:20px;flex:1;align-items:center;padding-top:40px">
<div style="width:56px;height:56px;border-radius:8px;background:var(--primary-tint);color:var(--primary);display:flex;align-items:center;justify-content:center">{ic("lock",28)}</div>
<div class="col" style="gap:4px;text-align:center"><div style="font:600 24px/32px Inter">Nhập mã PIN</div><div class="sec">Số dư được ẩn cho tới khi bạn mở khóa.</div></div>
<div class="fl" style="gap:16px"><span class="pd f"></span><span class="pd f"></span><span class="pd f"></span><span class="pd"></span><span class="pd"></span><span class="pd"></span></div>
<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;margin-top:auto">{kp}</div>
<div style="padding-bottom:16px"><span class="ct" style="color:var(--primary);font-size:14px">Quên mã PIN? Đăng nhập lại</span></div></div>''')
ghost='<div class="pad col" style="gap:12px;padding-top:16px;opacity:.5"><div class="card" style="height:120px"></div><div class="card" style="height:80px"></div><div class="card" style="height:200px"></div></div>'
a08=phone(ghost+f'<div class="dim"><div class="dlg"><div class="ct" style="font-size:18px">Phiên đã hết hạn</div><div class="bd" style="color:var(--ink-secondary)">Vì lý do bảo mật, bạn cần đăng nhập lại. Dữ liệu bạn đang nhập vẫn được giữ lại.</div>{btn("Đăng nhập lại")}</div></div>')
a09=phone(ghost+f'<div class="dim"><div class="dlg"><div class="ct" style="font-size:18px">Đăng xuất?</div><div class="bd" style="color:var(--ink-secondary)">Dữ liệu của bạn vẫn được lưu an toàn. Bạn có thể đăng nhập lại bất cứ lúc nào.</div><div class="row" style="gap:8px"><div style="flex:1">{btn("Hủy","bs")}</div><div style="flex:1">{btn("Đăng xuất","bdn")}</div></div></div></div>')
L=labelled
boards=[]
screens=[('AUTH-01','Welcome','Chính','AUTH-02, AUTH-03'),('AUTH-02','Đăng ký','Tạo/Sửa','AUTH-04'),('AUTH-03','Đăng nhập','Chính','AUTH-05, AUTH-07, HOME-01, ONB-01'),('AUTH-04','Xác minh tài khoản','Con','ONB-01, AUTH-06'),('AUTH-05','Quên mật khẩu','Con','AUTH-04'),('AUTH-06','Đặt lại mật khẩu','Con','AUTH-03'),('AUTH-07','Khóa ứng dụng','Chính','HOME-01'),('AUTH-08','Phiên hết hạn','Dialog','AUTH-03'),('AUTH-09','Xác nhận đăng xuất','Dialog','AUTH-01'),('AUTH-10','Đăng nhập thất bại / khóa tạm','State','AUTH-03, AUTH-05')]
ov=head('Canvas 01 · Đợt 1 · Giai đoạn 1','Authentication','10 màn: đăng ký, đăng nhập, xác minh, quên và đặt lại mật khẩu, khóa ứng dụng, phiên hết hạn, đăng xuất. Dùng token và component của Canvas 00 (Locked). Mỗi màn 390×844.')
ov+='<div class="col"><div class="h2">Luồng chính</div>'+flow(['AUTH-01 Welcome','AUTH-02 Đăng ký','AUTH-04 Xác minh','ONB-01 Giới thiệu (Canvas 02)'])+flow(['AUTH-03 Đăng nhập','AUTH-07 Khóa ứng dụng','HOME-01 Home (Canvas 03)'])+flow(['AUTH-03','AUTH-05 Quên mật khẩu','AUTH-04 Xác minh','AUTH-06 Đặt lại','AUTH-03'])+flow(['Mọi màn','AUTH-08 Phiên hết hạn','AUTH-03','Quay về đúng màn trước đó'])+'</div>'
ov+='<div class="col"><div class="h2">Danh sách màn hình</div>'+table(['ID','Màn hình','Loại','Đi tới','Trạng thái'],[[a,b,c,d,okb('Đã thiết kế')] for a,b,c,d in screens])+'</div>'
ov+='<div class="col"><div class="h2">Tiêu chí riêng của canvas 01 (§11.2.1)</div>'+table(['Tiêu chí','Cách đáp ứng trong thiết kế','Màn'],[
['Lỗi đăng nhập không tiết lộ tài khoản có tồn tại','Một thông báo chung "Email hoặc mật khẩu chưa đúng"; Quên mật khẩu dùng câu "Nếu email có trong hệ thống…"','AUTH-10, AUTH-05'],
['Trạng thái khóa tạm','Banner cảnh báo có giờ mở lại, nút bị vô hiệu, vẫn có lối đặt lại mật khẩu','AUTH-10'],
['Đặt lại mật khẩu đủ bước và hết hạn mã','Quên → Xác minh OTP → Đặt mật khẩu mới; hiển thị thời gian còn hiệu lực','AUTH-05, 04, 06'],
['Phiên hết hạn không mất dữ liệu đang nhập','Dialog nói rõ dữ liệu được giữ; đăng nhập xong quay về đúng màn','AUTH-08'],
['Khóa ứng dụng không hiện số dư','Màn khóa phủ toàn màn hình, không có nội dung phía sau','AUTH-07']])+'</div>'
ov+='<div class="col"><div class="h2">Quyết định và ghi chú thiết kế</div>'+rules(['Tên hiển thị (GAP-02) là trường không bắt buộc ở AUTH-02, không thêm bước onboarding.','Không có đăng nhập mạng xã hội trong MVP, nên màn đăng nhập chỉ có email và mật khẩu.','PIN 6 số, có Face ID hoặc vân tay nếu thiết bị hỗ trợ. Quên PIN dẫn về đăng nhập lại (AUTH-03). Cài đặt khóa nằm ở SET-05.','Đổi mật khẩu khi đã đăng nhập ở SET-04 (GAP-07), dùng lại các quy tắc mật khẩu của AUTH-06.'])+'</div>'
ov+='<div class="col"><div class="h2">Trạng thái DoD</div>'+table(['Cấp','Trạng thái'],[['Màn hình','10/10 đã vẽ: mặc định, focus, lỗi, khóa tạm, dialog'],['Canvas','Đầy đủ luồng và tiêu chí riêng; chờ bạn duyệt'],['Token','Chỉ dùng token Canvas 00; chữ 4.5:1, viền control 3:1, vùng chạm tối thiểu 44px'],['Chưa làm','Bản Dark của từng màn, gắn mã BR chi tiết (làm ở bước bàn giao)']])+'</div>'
boards.append(('Main.dc.html','01.0 Tổng quan và luồng',ov,1200,1950))
for fn,t,eb,ls,it in [
 ('A.dc.html','01.1 Welcome, Đăng ký, Đăng nhập, Xác minh','Luồng vào app','Từ lần mở đầu tiên tới tài khoản đã xác minh.',[L('AUTH-01','Welcome',a01,'AUTH-02, AUTH-03'),L('AUTH-02','Đăng ký',a02,'AUTH-04'),L('AUTH-03','Đăng nhập',a03,'AUTH-05, AUTH-07, HOME-01'),L('AUTH-04','Xác minh tài khoản',a04,'ONB-01, AUTH-06')]),
 ('B.dc.html','01.2 Quên, Đặt lại mật khẩu, Lỗi đăng nhập','Khôi phục và trạng thái lỗi','Thông báo lỗi chung, khóa tạm và đặt lại có thời hạn.',[L('AUTH-05','Quên mật khẩu',a05,'AUTH-04'),L('AUTH-06','Đặt lại mật khẩu',a06,'AUTH-03'),L('AUTH-10','Đăng nhập thất bại',a10a,'AUTH-03, AUTH-05'),L('AUTH-10','Khóa tạm',a10b,'AUTH-05')]),
 ('C.dc.html','01.3 Khóa ứng dụng, Phiên hết hạn, Đăng xuất','Bảo vệ phiên và dữ liệu','Màn khóa không hiện số dư; dialog giữ dữ liệu đang nhập.',[L('AUTH-07','Khóa ứng dụng',a07,'HOME-01'),L('AUTH-08','Phiên hết hạn',a08,'AUTH-03'),L('AUTH-09','Xác nhận đăng xuất',a09,'AUTH-01')])]:
    b,w,h=phones_board('Canvas 01 · '+eb,t.split(' ',1)[1],ls,it)
    boards.append((fn,t,b,w,h))
cj=write_canvas('/home/claude/pfm/out01','PFM Mobile – Canvas 01 Authentication',boards,'Canvas 01 – Authentication (AUTH-01 đến AUTH-10) · Đợt 1')
bo=cj['boards']; y=0
bo['Main.dc.html'].update(x=0,y=0)
for fn in ['A.dc.html','B.dc.html','C.dc.html']:
    bo[fn].update(x=1280,y=y); y+=bo[fn]['h']+120
json.dump(cj,open('/home/claude/pfm/out01/canvas.json','w'),ensure_ascii=False)
print({k:(v['w'],v['h']) for k,v in bo.items()})
