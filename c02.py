from lib import *
H1='font:600 24px/32px Inter;letter-spacing:-0.01em'
def steps(n,total=4): return '<div class="step">'+''.join(f'<i class="{"on" if i<n else ""}"></i>' for i in range(total))+'</div>'
def topbar(n,opt=False,skip=False):
    r=f'<button class="btn bt" style="height:44px">Bỏ qua</button>' if skip else ''
    return f'{header("",True,r)}{steps(n)}'
def intro(page,title,desc,vis):
    dots=''.join(f'<span style="width:{20 if i==page else 8}px;height:8px;border-radius:4px;background:{"var(--primary)" if i==page else "var(--hairline)"}"></span>' for i in range(3))
    last=page==2
    return phone(f'''<div class="hdr" style="justify-content:flex-end"><button class="btn bt">Bỏ qua</button></div><div class="pad col" style="flex:1;gap:24px;padding-top:8px">
<div class="card" style="height:300px;display:flex;flex-direction:column;justify-content:center;gap:12px;padding:20px">{vis}</div>
<div class="col" style="gap:8px"><div style="font:600 28px/36px Inter;letter-spacing:-0.01em">{title}</div><div class="bd" style="color:var(--ink-secondary)">{desc}</div></div>
<div class="fl" style="gap:6px">{dots}</div><div style="flex:1"></div>{btn("Bắt đầu thiết lập" if last else "Tiếp tục")}<div style="height:16px"></div></div>''')
v1=txrow('Ă','Cà phê','Hôm nay · Tiền mặt',-45000,'e')+txrow('L','Lương tháng 12','01/12 · Ngân hàng',25000000,'i')
v2='<div class="ct">Ăn uống</div><div class="row" style="justify-content:space-between"><span class="sec">Đã chi 2.800.000 ₫</span><span class="sec">/ 4.000.000 ₫</span></div><div class="prog"><i style="width:70%;background:var(--primary)"></i></div><div class="ct" style="margin-top:8px">Mua sắm</div><div class="row" style="justify-content:space-between"><span class="sec" style="color:var(--warning)">Sắp vượt: 92%</span><span class="sec">/ 1.500.000 ₫</span></div><div class="prog"><i style="width:92%;background:var(--warning-fill)"></i></div>'
v3='<div class="cap">Tài sản ròng</div><div class="amt">248.600.000 ₫</div><div class="row" style="justify-content:space-between"><span class="sec">Tài sản 310.000.000 ₫</span><span class="sec">Nợ 61.400.000 ₫</span></div><div class="prog"><i style="width:80%;background:var(--income-fill)"></i></div>'
o1=intro(0,'Ghi thu chi trong vài giây','Thêm một khoản chi hay thu chỉ với vài chạm, lúc nào cũng làm được.','<div style="margin:-12px">'+v1+'</div>')
o2=intro(1,'Ngân sách giúp bạn không vượt chi','Đặt hạn mức theo danh mục và nhận cảnh báo khi sắp chạm ngưỡng.',v2)
o3=intro(2,'Thấy rõ tài sản và nợ','Theo dõi tài sản ròng, mục tiêu tiết kiệm và báo cáo theo tháng.',v3)
def typ(name,sub,on=False,icn='wallet'):
    cls='sel' if on else ''
    st='background:var(--primary-tint);border:1px solid var(--primary)' if on else 'background:var(--surface);border:1px solid var(--hairline)'
    chk=f'<span style="color:var(--primary)">{ic("check",20,"currentColor",2.2)}</span>' if on else ''
    return f'<div style="{st};border-radius:8px;padding:12px;display:flex;gap:12px;align-items:center;min-height:64px"><div class="dot" style="background:var(--surface);color:var(--primary);border:1px solid var(--hairline)">{ic(icn,20)}</div><div style="flex:1"><div class="ct" style="font-weight:500">{name}</div><div class="cap">{sub}</div></div>{chk}</div>'
o4=phone(f'''{topbar(1)}<div class="pad col" style="gap:16px;flex:1;padding-top:16px">
<div class="col" style="gap:4px"><div style="{H1}">Tạo tài khoản đầu tiên</div><div class="sec">Chọn nơi bạn đang giữ tiền. Thêm các tài khoản khác sau.</div></div>
<div class="col" style="gap:8px">{typ("Tiền mặt","Ví, tiền trong nhà",False,"banknote")}{typ("Ngân hàng","Tài khoản thanh toán",True,"landmark")}{typ("Ví điện tử","MoMo, ZaloPay, ...",False,"smartphone")}</div>
{field("Tên tài khoản","Techcombank")}
<div class="fld"><label for="ob">Số dư hiện tại</label><div class="in" style="height:56px"><input id="ob" value="12.450.000" readonly style="font:600 20px/28px Inter"><span class="sec" style="font-weight:600">₫</span></div><div class="hp">Đây là số dư ban đầu, không được tính là thu nhập.</div></div>
<div style="flex:1"></div>{btn("Tiếp tục")}<div style="height:16px"></div></div>''')
cats=[('Ăn uống',1),('Di chuyển',1),('Nhà ở',1),('Mua sắm',1),('Giải trí',0),('Sức khỏe',1),('Học tập',0),('Hóa đơn',1),('Du lịch',0),('Quà tặng',0),('Lương',1),('Thưởng',0)]
chips=''.join(f'<span class="chip {"on" if on else ""}">{ic("check",14,"currentColor",2.4)+"&nbsp;" if on else ""}{n}</span>' for n,on in cats)
o5=phone(f'''{topbar(2)}<div class="pad col" style="gap:16px;flex:1;padding-top:16px">
<div class="col" style="gap:4px"><div style="{H1}">Chọn danh mục</div><div class="sec">Chọn những danh mục bạn hay dùng. Chỉnh sửa lại bất cứ lúc nào ở mục Danh mục.</div></div>
<div class="row" style="flex-wrap:wrap;gap:8px">{chips}</div>
<div class="cap">Đã chọn 7 danh mục</div>
<div style="flex:1"></div>{btn("Tiếp tục")}<div style="height:16px"></div></div>''')
o6=phone(f'''{topbar(3,True,True)}<div class="pad col" style="gap:16px;flex:1;padding-top:16px">
<div class="col" style="gap:8px"><span class="badge" style="background:var(--muted);color:var(--ink-secondary);align-self:flex-start">Tùy chọn</span><div style="{H1}">Đặt ngân sách tháng này</div><div class="sec">Một con số tổng giúp bạn thấy mình còn được chi bao nhiêu.</div></div>
<div class="fld"><label for="bg">Ngân sách tháng</label><div class="in foc" style="height:56px"><input id="bg" value="10.000.000" readonly style="font:600 20px/28px Inter"><span class="sec" style="font-weight:600">₫</span></div></div>
<div class="row" style="gap:8px"><span class="chip">5 triệu</span><span class="chip on">10 triệu</span><span class="chip">15 triệu</span></div>
<div class="card col" style="gap:4px"><div class="cap">Mỗi ngày bạn có thể chi khoảng</div><div class="ct">322.000 ₫</div></div>
<div style="flex:1"></div>{btn("Lưu ngân sách")}{btn("Để sau","bt","style='width:100%'")}</div>''')
o7=phone(f'''{topbar(4,True,True)}<div class="pad col" style="gap:16px;flex:1;padding-top:16px">
<div class="col" style="gap:8px"><span class="badge" style="background:var(--muted);color:var(--ink-secondary);align-self:flex-start">Tùy chọn</span><div style="{H1}">Ghi giao dịch đầu tiên</div><div class="sec">Thử ghi một khoản chi gần đây để xem Tổng quan hoạt động.</div></div>
<div style="display:flex;border:1px solid var(--border-control);border-radius:6px;overflow:hidden;height:44px"><div style="flex:1;display:flex;align-items:center;justify-content:center;background:var(--primary);color:var(--on-primary);font:600 14px/20px Inter">Chi</div><div style="flex:1;display:flex;align-items:center;justify-content:center;font:500 14px/20px Inter">Thu</div></div>
<div class="fld"><label for="tx">Số tiền</label><div class="in" style="height:64px"><input id="tx" value="45.000" readonly style="font:600 28px/36px Inter"><span class="sec" style="font-weight:600">₫</span></div></div>
{field("Danh mục","Ăn uống",right='<span style="color:var(--ink-tertiary)">'+ic("down",20)+'</span>')}
{field("Tài khoản","Techcombank",right='<span style="color:var(--ink-tertiary)">'+ic("down",20)+'</span>')}
<div style="flex:1"></div>{btn("Lưu giao dịch")}{btn("Để sau","bt","style='width:100%'")}</div>''')
def sumrow(i,t,v): return f'<div style="display:flex;gap:12px;align-items:center;padding:12px 16px;border-top:1px solid var(--hairline)"><span style="color:var(--income)">{ic("check",20,"currentColor",2.2)}</span><span style="flex:1" class="bd">{t}</span><span class="ct" style="font-weight:500">{v}</span></div>'
o8=phone(f'''<div class="pad col" style="gap:20px;flex:1;padding-top:48px;align-items:center;text-align:center">
<div style="width:64px;height:64px;border-radius:50%;background:var(--income-tint);color:var(--income);display:flex;align-items:center;justify-content:center">{ic("check",32,"currentColor",2.2)}</div>
<div class="col" style="gap:8px"><div style="font:600 28px/36px Inter">Đã sẵn sàng</div><div class="sec">Bạn có thể thêm tài khoản, danh mục và ngân sách bất cứ lúc nào.</div></div>
<div class="card" style="padding:0;width:100%;text-align:left"><div style="padding:12px 16px" class="ct">Thiết lập của bạn</div>{sumrow(0,"Tài khoản Techcombank","12.450.000 ₫")}{sumrow(0,"Danh mục","7")}{sumrow(0,"Ngân sách tháng","10.000.000 ₫")}{sumrow(0,"Giao dịch đầu tiên","1")}</div>
<div style="flex:1"></div><div style="width:100%">{btn("Vào trang Tổng quan")}</div><div style="height:16px"></div></div>''')
L=labelled
boards=[]
screens=[('ONB-01','Giới thiệu giá trị (3 trang)','Chính','ONB-02'),('ONB-02','Tạo tài khoản đầu tiên','Tạo/Sửa','ONB-03'),('ONB-03','Chọn danh mục gợi ý','Con','ONB-04'),('ONB-04','Đặt ngân sách đầu (tùy chọn)','Con','ONB-05'),('ONB-05','Giao dịch đầu tiên (tùy chọn)','Con','ONB-06'),('ONB-06','Hoàn tất thiết lập','Chính','HOME-01')]
ov=overview('Canvas 02 · Đợt 1 · Giai đoạn 1','Onboarding','6 màn, kết thúc ở Home. Bắt buộc chỉ 3 bước: giới thiệu, tài khoản đầu tiên, danh mục. Ngân sách đầu và giao dịch đầu là tùy chọn, bỏ qua được.',
 [['AUTH-04 Xác minh','ONB-01 Giới thiệu','ONB-02 Tài khoản','ONB-03 Danh mục','ONB-04 Ngân sách (tùy chọn)','ONB-05 Giao dịch (tùy chọn)','ONB-06 Hoàn tất','HOME-01']],
 screens,
 [['Tối đa 3 bước bắt buộc','Bắt buộc: giới thiệu, tài khoản, danh mục. ONB-04 và ONB-05 có nhãn "Tùy chọn" và nút "Để sau"','ONB-01..05'],
  ['Chỉ 3 loại tài khoản','Tiền mặt, Ngân hàng, Ví điện tử','ONB-02'],
  ['Số dư đầu là opening_balance, không phải thu nhập','Ghi chú dưới ô số dư: "không được tính là thu nhập"','ONB-02'],
  ['Kết thúc ở Home có dữ liệu hoặc empty hợp lý','Màn tóm tắt rồi vào HOME-01; nếu bỏ qua mọi bước tùy chọn thì HOME-02','ONB-06'],
  ['Quay lại sửa bước trước, thoát giữa chừng giữ tiến độ','Nút quay lại ở mọi bước; thanh tiến độ 4 phần; lưu nháp sau mỗi bước','ONB-02..05']],
 ['ONB-04 và ONB-05 theo hướng "tùy chọn, bỏ qua được" cho đến khi Product Owner chốt khác (mâu thuẫn PRD/US ở §8.4 và §9.10).','Tên hiển thị (GAP-02) nằm ở AUTH-02, nên onboarding không thêm bước.','Giá trị gợi ý ngân sách (5, 10, 15 triệu) nên lấy từ cấu hình, không cố định trong ứng dụng.','Danh mục gợi ý lấy từ danh sách mặc định của CAT-01, người dùng chỉnh được sau.'],
 DOD_STD(8))
boards.append(('Main.dc.html','02.0 Tổng quan và luồng',ov,1200,1650))
for fn,t,eb,ls,it in [
 ('A.dc.html','02.1 Giới thiệu và Tài khoản đầu tiên','Giới thiệu và bước bắt buộc đầu','Ba trang giới thiệu, rồi tạo tài khoản đầu tiên.',[L('ONB-01','Giới thiệu 1/3',o1,'ONB-02'),L('ONB-01','Giới thiệu 2/3',o2,'ONB-02'),L('ONB-01','Giới thiệu 3/3',o3,'ONB-02'),L('ONB-02','Tạo tài khoản đầu tiên',o4,'ONB-03')]),
 ('B.dc.html','02.2 Danh mục, Ngân sách, Giao dịch, Hoàn tất','Danh mục, các bước tùy chọn và hoàn tất','Hai bước tùy chọn có nhãn và nút "Để sau".',[L('ONB-03','Chọn danh mục gợi ý',o5,'ONB-04'),L('ONB-04','Đặt ngân sách đầu',o6,'ONB-05'),L('ONB-05','Giao dịch đầu tiên',o7,'ONB-06'),L('ONB-06','Hoàn tất thiết lập',o8,'HOME-01')])]:
    b,w,h=phones_board('Canvas 02 · '+eb,t.split(' ',1)[1],ls,it); boards.append((fn,t,b,w,h))
finish('/home/claude/pfm/out02','PFM Mobile – Canvas 02 Onboarding','Canvas 02 – Onboarding (ONB-01 đến ONB-06) · Đợt 1',boards,{'Main.dc.html':(0,0),'A.dc.html':(1280,0),'B.dc.html':(1280,1360)})
