from lib import *
H1='font:600 24px/32px Inter;letter-spacing:-0.01em'
def periodpill(): return f'<span class="pill">{ic("cal",16)}Tháng 12/2026{ic("down",16)}</span>'
def home_head(): return f'<div class="hdr" style="padding:0 16px"><div style="flex:1;font:600 24px/32px Inter;letter-spacing:-0.01em">Tổng quan</div>{periodpill()}</div>'
def bal(amount='248.600.000 ₫',sub='3 tài khoản'):
    return f'<div class="card col pad" style="margin:0 16px;gap:4px"><div class="cap">Tổng số dư</div><div class="amtl">{amount}</div><div class="row" style="gap:4px;color:var(--primary);font:500 13px/20px Inter">{sub}{ic("right",16)}</div></div>'
def flowcell(lbl,val,col,ico): return f'<div class="card col" style="gap:4px;flex:1;padding:12px"><div class="row" style="gap:6px;color:var(--{col})">{ic(ico,16,"currentColor",2)}<span class="cap" style="color:var(--ink-secondary)">{lbl}</span></div><div class="ct" style="color:var(--{col});font-size:16px">{val}</div></div>'
def flows(i='25.000.000 ₫',e='8.450.000 ₫'): return f'<div class="row" style="gap:12px;padding:0 16px">{flowcell("Thu",i,"income","arrowdown")}{flowcell("Chi",e,"expense","arrowup")}</div>'
def budget(): return '<div class="card col" style="margin:0 16px;gap:8px;padding:12px 16px"><div class="row" style="justify-content:space-between"><span class="ct">Ngân sách tháng</span><span class="sec">62%</span></div><div class="prog"><i style="width:62%;background:var(--primary)"></i></div><div class="row" style="justify-content:space-between"><span class="sec">Đã chi 6.200.000 ₫</span><span class="sec">Còn 3.800.000 ₫</span></div></div>'
def recent(): return '<div class="col" style="gap:0;margin:0 16px"><div class="row" style="justify-content:space-between;padding:4px 0"><span class="ct">Giao dịch gần đây</span><span class="sec" style="color:var(--primary);font-weight:500">Xem tất cả</span></div><div class="card" style="padding:0;overflow:hidden">'+txrow('Ă','Cà phê','Hôm nay · Tiền mặt',-45000,'e').replace('border-top:1px solid var(--hairline)','')+txrow('L','Lương tháng 12','01/12 · Techcombank',25000000,'i')+txrow('Đ','Chuyển sang ví tiết kiệm','30/11 · Ví',2000000,'t')+'</div></div>'
h1=phone(f'<div class="col" style="gap:12px;flex:1">{home_head()}{bal()}{flows()}{budget()}{recent()}</div>',nav=0,fab=True)
# HOME-02 empty
def emp(icn,t,d,cta=None):
    c=f'<div style="width:100%">{btn(cta,"bp","style=\'height:44px\'")}</div>' if cta else ''
    return f'<div class="card col" style="margin:0 16px;align-items:center;text-align:center;gap:8px;padding:20px"><div class="dot" style="background:var(--primary-tint);color:var(--primary)">{ic(icn,20)}</div><div class="ct">{t}</div><div class="sec">{d}</div>{c}</div>'
h2=phone(f'<div class="col" style="gap:12px;flex:1">{home_head()}{bal("0 ₫","Chưa có tài khoản")}{emp("wallet","Thêm tài khoản đầu tiên","Thêm tiền mặt, tài khoản ngân hàng hoặc ví điện tử. Sau đó bạn có thể ghi giao dịch đầu tiên.","Thêm tài khoản")}</div>',nav=0,fab=True)
# HOME-03 period sheet
opts=[('Tuần này',0),('Tháng này',1),('Tháng trước',0),('Quý này',0),('Năm nay',0),('Tùy chọn khoảng ngày',0)]
rows=''.join(f'<div style="display:flex;align-items:center;gap:12px;min-height:48px;padding:0 12px;border-radius:6px;{"background:var(--primary-tint);color:var(--primary);font-weight:600" if on else ""}"><span style="flex:1" class="bd">{n}</span>{ic("check",20,"currentColor",2.2) if on else ""}</div>' for n,on in opts)
ghost='<div class="col" style="gap:12px;flex:1;opacity:.5">'+home_head()+bal()+flows()+'</div>'
h3=phone(ghost,nav=0,over_ph=f'<div class="dim" style="padding:0"></div><div class="sheet"><div class="grab"></div><div class="ct" style="font-size:18px">Chọn kỳ xem</div>{rows}<div class="cap">Kỳ này dùng chung với màn Báo cáo.</div></div>')
# HOME-04 detail
cats=[('Ăn uống','2.800.000 ₫','33%',CAT[0]),('Di chuyển','1.600.000 ₫','19%',CAT[1]),('Nhà ở','1.500.000 ₫','18%',CAT[2]),('Mua sắm','1.400.000 ₫','17%',CAT[3]),('Khác','1.150.000 ₫','13%',CAT[4])]
bar='<div style="display:flex;height:12px;border-radius:6px;overflow:hidden;gap:2px">'+''.join(f'<i style="width:{p};background:{c}"></i>' for n,v,p,c in cats)+'</div>'
cl=''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--hairline)"><i style="width:12px;height:12px;border-radius:3px;background:{c};flex:none"></i><span class="bd" style="flex:1">{n}</span><span class="cap">{p}</span><span class="ct" style="font-weight:500;width:104px;text-align:right">{v}</span></div>' for n,v,p,c in cats)
h4=phone(f'''{header("Thu chi",True,periodpill())}<div class="col" style="gap:12px;flex:1">
<div style="display:flex;border-bottom:1px solid var(--hairline);padding:0 16px"><div style="padding:10px 16px;font:600 14px/20px Inter;color:var(--primary);border-bottom:2px solid var(--primary)">Chi tiêu</div><div style="padding:10px 16px;font:500 14px/20px Inter;color:var(--ink-secondary)">Thu nhập</div></div>
<div class="pad col" style="gap:4px"><div class="cap">Tổng chi</div><div class="amt" style="color:var(--expense)">−8.450.000 ₫</div></div>
<div class="pad">{bar}</div>
<div class="card" style="margin:0 16px;padding:0;overflow:hidden">{cl.replace("border-top:1px solid var(--hairline)","",1)}</div>
<div class="pad cap">Chuyển khoản giữa các tài khoản không được tính vào thu chi.</div></div>''')
# HOME-05 accounts
acc=[('Techcombank','Ngân hàng','12.450.000 ₫','landmark'),('Tiền mặt','Tiền mặt','1.150.000 ₫','banknote'),('MoMo','Ví điện tử','2.300.000 ₫','smartphone'),('Vietcombank','Ngân hàng','232.700.000 ₫','landmark')]
al=''.join(f'<div class="tx" style="{"border-top:0" if i==0 else ""}"><div class="dot" style="background:var(--primary-tint);color:var(--primary)">{ic(k,20)}</div><div style="flex:1"><div style="font:500 14px/22px Inter">{n}</div><div class="cap">{t}</div></div><div class="ct" style="font-weight:500">{v}</div></div>' for i,(n,t,v,k) in enumerate(acc))
h5=phone(f'''{header("Số dư theo tài khoản",True)}<div class="col" style="gap:12px;flex:1"><div class="pad col" style="gap:4px"><div class="cap">Tổng số dư</div><div class="amtl">248.600.000 ₫</div></div>
<div class="card" style="margin:0 16px;padding:0;overflow:hidden">{al}</div>
<div class="pad cap">Tổng số dư chỉ gồm tài khoản tiền. Tài sản và nợ xem ở Tài sản ròng.</div>
<div style="flex:1"></div><div class="pad" style="padding-bottom:16px">{btn("Thêm tài khoản","bs")}</div></div>''')
# HOME-06 offline with cached data, and no-data error
h6=phone(f'''<div class="col" style="gap:12px;flex:1">{home_head()}
<div style="margin:0 16px;display:flex;gap:8px;align-items:flex-start;background:var(--warning-tint);border:1px solid var(--warning);color:var(--warning);border-radius:8px;padding:12px;font:500 13px/20px Inter">{ic("alert",18)}<span style="flex:1">Không có kết nối. Đang hiển thị số liệu đã lưu lúc 09:30.</span><span style="font-weight:600;text-decoration:underline">Thử lại</span></div>
{bal()}{flows()}{budget()}</div>''',nav=0)
h6b=phone(f'''<div class="col" style="gap:12px;flex:1">{home_head()}
<div class="card col" style="margin:48px 16px 0;gap:12px;align-items:center;text-align:center;padding:24px"><div class="dot" style="background:var(--warning-tint);color:var(--warning)">{ic("alert",20)}</div><div class="ct">Không tải được dữ liệu</div><div class="sec">Kiểm tra kết nối mạng rồi thử lại. Dữ liệu của bạn vẫn an toàn.</div><div style="width:100%">{btn(ic("refresh",18)+" Thử lại","bs","style='height:44px'")}</div></div></div>''',nav=0)
L=labelled
boards=[]
screens=[('HOME-01','Home','Chính','TXN-01, ACT-01, BUD-01, NW-01, REP-01, ACC-01'),('HOME-02','Home chưa có dữ liệu','State','ACC-03, TXN-01'),('HOME-03','Chọn kỳ xem','Sheet','HOME-01, REP-05'),('HOME-04','Chi tiết thu chi trong kỳ','Con','REP-02, ACT-01 (đã lọc)'),('HOME-05','Chi tiết số dư theo tài khoản','Con','ACC-01, ACC-02'),('HOME-06','Lỗi tải / mất kết nối (2 trạng thái)','State','Thử lại')]
ov=overview('Canvas 03 · Đợt 1 · Giai đoạn 1','Home','6 màn: Home tổng quan, trạng thái trống, chọn kỳ, chi tiết thu chi, số dư theo tài khoản, lỗi tải. Ưu tiên tổng quan và dòng tiền, không thành trang báo cáo.',
 [['AUTH-07 / ONB-06','HOME-01 Home','HOME-03 Chọn kỳ','HOME-01'],['HOME-01','HOME-04 Thu chi','REP-02 / ACT-01 (placeholder)'],['HOME-01','HOME-05 Số dư theo tài khoản','ACC-01 / ACC-02 (placeholder)'],['HOME-02 Trống','ACC-03 Thêm tài khoản (placeholder)','HOME-01']],
 screens,
 [['Tổng số dư chỉ từ tài khoản tiền','Thẻ số dư ghi rõ "tài khoản", chú thích ở HOME-05; tài sản và nợ thuộc Net Worth','HOME-01, 05'],
  ['Transfer không tính vào thu chi','Giao dịch chuyển khoản hiển thị màu transfer, không cộng vào Thu hoặc Chi; chú thích ở HOME-04','HOME-01, 04'],
  ['Kỳ đang xem luôn hiển thị','Nút chọn kỳ nằm trên header, cùng bộ kỳ với REP-05','HOME-01, 03'],
  ['Không có paywall ở Home','Không có banner nâng cấp hay khóa tính năng','HOME-01'],
  ['Số liệu khớp Reports cùng kỳ (GBR-013)','Thu, Chi và Tổng số dư cùng công thức với REP-01; lấy từ cùng một nguồn dữ liệu','HOME-01, 04'],
  ['Ưu tiên tổng quan và dòng tiền','Thứ tự: số dư, thu chi, ngân sách, giao dịch gần đây; biểu đồ nằm ở Báo cáo','HOME-01']],
 ['HOME-01 hiển thị 3 giao dịch gần đây (theo PRD); bản đầy đủ ở ACT-01. Số lượng nên lấy từ cấu hình.','Nút thêm giao dịch nổi (FAB) ở góc phải, vùng chạm 56px, dẫn tới TXN-01.','Ngân sách trên Home chỉ là tổng; chi tiết theo danh mục ở BUD-01.','Mất mạng nhưng có dữ liệu đã lưu: hiện số liệu cũ kèm giờ lưu (HOME-06a). Chưa có dữ liệu nào: chỉ hiện lỗi và nút Thử lại, không dùng skeleton (HOME-06b). Skeleton chỉ dành cho lúc đang tải.'],
 DOD_STD(6))
boards.append(('Main.dc.html','03.0 Tổng quan và luồng',ov,1200,1700))
for fn,t,eb,ls,it in [
 ('A.dc.html','03.1 Home, Home trống, Chọn kỳ','Màn chính và hai trạng thái','Home đầy đủ, người dùng mới chưa có dữ liệu, và sheet chọn kỳ.',[L('HOME-01','Home',h1,'TXN-01, ACT-01, BUD-01, REP-01'),L('HOME-02','Home chưa có dữ liệu',h2,'ACC-03, TXN-01'),L('HOME-03','Chọn kỳ xem',h3,'HOME-01')]),
 ('B.dc.html','03.2 Chi tiết thu chi, Số dư theo tài khoản, Lỗi tải','Màn con và trạng thái lỗi','Các màn đi sâu từ Home, và hai trạng thái mất kết nối.',[L('HOME-04','Chi tiết thu chi',h4,'REP-02, ACT-01'),L('HOME-05','Số dư theo tài khoản',h5,'ACC-01, ACC-02'),L('HOME-06a','Mất kết nối, có dữ liệu đã lưu',h6,'Thử lại'),L('HOME-06b','Lỗi, chưa có dữ liệu',h6b,'Thử lại')])]:
    b,w,hh=phones_board('Canvas 03 · '+eb,t.split(' ',1)[1],ls,it); boards.append((fn,t,b,w,hh))
finish('/home/claude/pfm/out03','PFM Mobile – Canvas 03 Home','Canvas 03 – Home (HOME-01 đến HOME-06) · Đợt 1',boards,{'Main.dc.html':(0,0),'A.dc.html':(1280,0),'B.dc.html':(1280,1360)})
