# Đối chiếu code với canvas (cập nhật 05/12/2026)

Nguồn: rà soát bằng ảnh chụp bản web (24 màn) so với canvas `merged/c01..c22` (bản sáng). **Chưa so**: bản tối (`_dark`), biến thể B/C, màn Thêm giao dịch, Onboarding trước Tổng quan, các màn Chi tiết (tài sản, nợ, mục tiêu, giao dịch). Danh sách tài sản/nợ/mục tiêu mới chụp được lúc trống. Quyết định liên quan ở [DEVIATIONS.md](../DEVIATIONS.md) D-73..D-76.

## Trạng thái từng canvas
| Canvas | Màn | Trạng thái |
|---|---|---|
| c01 | Chào, Đăng ký, Đăng nhập | Xong phần chính (D-74); còn mục "Còn thiếu" bên dưới. Xác minh email (AUTH-04/05) chưa làm |
| c02 | Giới thiệu, Tài khoản đầu tiên | **Chưa so** |
| c03 | Tổng quan | Xong phần chính (D-74); còn mục "Còn thiếu" |
| c04 | Hoạt động | Xong danh sách, tìm kiếm, bộ lọc (D-78); D-89 xong Chi tiết thu/chi (ACT-04), chip tháng, lọc sẵn theo tài khoản; còn ACT-08 (chưa có dữ liệu) |
| c05 | Tài khoản | Xong (D-76); còn mục "Còn thiếu" |
| c06 | Danh mục | Xong (D-75); còn mục "Còn thiếu" |
| c07 | Ngân sách | Xong danh sách (D-77); **còn biểu mẫu tạo** kiểu canvas (tab phân đoạn, số tiền lớn, dòng Kỳ áp dụng/Cảnh báo) và banner giới hạn Free "3/3 ngân sách" (BUD-02b) |
| c08 | Tài sản (danh sách, chi tiết, thêm/sửa) | Xong AST-01..04 (D-81); D-89 xong màn lịch sử định giá riêng và menu ⋮; **còn** Giá mua/lãi lỗ, Ghi chú |
| c09 | Khoản nợ | Xong LIA-01..04 (D-81); **còn** Đã trả lãi, Tài khoản trả mặc định, "Thanh lý", menu ⋮ |
| c10 | Tài sản ròng | Xong NW-01..03 (D-80); NW-04/05 đã có (D-81); D-89 xong biểu đồ đường và chip "Tất cả" |
| c11 | Mục tiêu | D-89 xong danh sách theo trạng thái, chi tiết, cột mốc, dự phóng (GOAL-10/12 phần tính); chưa chụp màn hình |
| c12 | Báo cáo | REP-02 đã có thanh tỷ lệ chồng và thanh từng danh mục theo màu danh mục (D-87); còn lại gần đúng |
| c13 | Gói dịch vụ | **Chưa làm** — canvas: bảng so sánh gói, paywall theo ngữ cảnh, chọn kỳ hạn; code: 2 thẻ chữ |
| c14 | Cài đặt | Xong SET-01 (D-79); D-89 xong SET-03 (trừ thiết bị/phiên, cần backend) và SET-04; **còn** SET-02 (chờ quyết định), Thông báo |
| c15 | Quyền riêng tư, Face ID, che nội dung | **Chưa so** |
| c16 | Trạng thái trống/cực trị | **Chưa so** |
| c17 | Giao dịch định kỳ | D-85 xong danh sách (tab, thẻ tháng, nhãn), lịch đến hạn; D-86 xong REC-02/04/05/06/07/08/09/10/10b, HOME-01b; TXN-02p, ACT-04b xong, đã so bản tối; D-89 xong LIA-11/12; D-91 xong LIA-13 (nhắc trả nợ định kỳ); **còn** LIA-02b, GOAL-02p |
| c18 | Đa tiền tệ, tỷ giá | D-85 xong chọn tiền tệ có ô tìm (CUR-01) và Tỷ giá có nhãn (CUR-02); D-86 xong CUR-03/04/07, ACC-01b, HOME-01c; TXN-02c, CUR-05/06 xong; **còn** CUR-08, TXN-10; chưa có JPY/KRW/SGD trong cấu hình |
| c19 | Dự báo | D-85 xong FCS-01..03 (biểu đồ đường, thu/chi, chi tiết tuần, bảng giả định); D-86 xong FCS-04/05, banner Tổng quan và tài khoản; đã so bản tối; **còn** REP-04b |
| c20, c22 | Gia đình, chuyển quyền chủ nhóm | Xong FAM-01..04, 05 (một phần), 10/10b, 15..17, SET-10b (D-82); D-83 làm tiếp FAM-05..09, 11..14, GOAL-13, mã lời mời, gửi lại; D-84 xong thêm giao dịch vào tài khoản của người khác, quy đổi tiền tệ, ngân sách theo danh mục, sửa/xóa mục tiêu chung; **còn** PLN-01/04 |
| c21 | Cập nhật MVP (ngân sách có định kỳ sắp tới, mục tiêu cá nhân/gia đình) | **Chưa so** |

## Lỗi chung còn lại
- Thanh tiêu đề có mũi tên quay lại: đã có `PageHeader` (D-75) nhưng mới dùng ở Tài khoản và Danh mục; các màn còn lại vẫn nút "Quay lại"/"Hủy" ở cuối.
- Form dài (tài sản, nợ, mục tiêu, định kỳ): đã chuyển sang dòng chọn có biểu tượng (D-86, D-88); còn lại gần đúng.
- Tab gạch chân `UnderlineTabs` mới dùng ở Danh mục.

## Còn thiếu ở các màn đã làm
| Màn | Còn thiếu | Lý do |
|---|---|---|
| Chào (AUTH-01) | Thẻ số dư minh họa | Chi phí/lợi ích thấp |
| Đăng ký/Đăng nhập | Đăng nhập Apple/Google, 2FA/passkey, xác minh email thật (AUTH-04/05), đăng nhập sinh trắc ngay màn Đăng nhập, thanh đo độ mạnh mật khẩu | Cần backend/dịch vụ email hoặc quyết định sản phẩm |
| Đăng ký | Nội dung và đường dẫn Điều khoản, Chính sách quyền riêng tư (`legal.termsUrl`/`privacyUrl`, hiện `null`) | **[CẦN ĐIỀN]** luật sư duyệt; tên văn bản mới chỉ in đậm, chưa bấm được |
| Đăng ký | Tên hiển thị mới chỉ được lưu, chưa hiện ở đâu (chưa có màn dùng) | Làm cùng c14 (thẻ hồ sơ) |
| Tổng quan | Mục "Tuần này" trong sheet chọn kỳ | Báo cáo chưa có kỳ tuần; thêm phải làm cả hai chỗ cho nhất quán |
| Tổng quan | Thẻ Ngân sách chỉ hiện khi xem theo một tháng có ngân sách tổng | Chủ ý: không bịa số cho quý/năm/khoảng tùy chọn |
| Danh mục | Thông báo trùng tên cụ thể ("Đã có danh mục chi tên …"); đang dùng câu chung | Cần thêm tham số tên vào thông báo lỗi |
| Tài khoản | Thông báo trùng tên cụ thể; "Xem tất cả giao dịch" chưa lọc sẵn theo tài khoản | Tab Hoạt động chưa nhận tham số lọc; làm cùng c04 |
| Tài khoản | Banner giới hạn Free ("tối đa 3 tài khoản", ACC-03) | Cấu hình gói chưa có giới hạn số tài khoản; cần chốt con số rồi thêm vào cấu hình |
| Tài khoản | Hộp thoại xác nhận lưu trữ (Alert) chưa kiểm được trên bản web | Chỉ thử được trên máy thật ([device-test-checklist.md](device-test-checklist.md)) |
| Ngân sách | Biểu mẫu tạo kiểu canvas: tab Tổng/Theo danh mục dạng phân đoạn, số tiền lớn, dòng chọn Danh mục / Kỳ áp dụng / Cảnh báo khi đạt | **Cần anh quyết**: có cho chỉnh kỳ áp dụng và ngưỡng cảnh báo theo từng ngân sách không (hiện kỳ là tháng lịch, ngưỡng là cấu hình chung `budgetWarnThresholds`) |
| Ngân sách | Thông báo trùng danh mục ngay dưới ô số tiền (hiện là cảnh báo chung ở danh sách, BUD-BR-013) | Cần thêm tên danh mục vào thông báo |
| Ngân sách | Banner giới hạn Free "3/3 ngân sách" (BUD-02b) | **Cần anh chốt con số**; cấu hình gói chưa có giới hạn số ngân sách |
| Ngân sách | Hộp xác nhận xóa (Alert) chưa kiểm được trên web; ngân sách nhiều danh mục dùng chung một ô biểu tượng (của danh mục đầu) | Thử trên máy thật; canvas chỉ có ngân sách một danh mục |
| Hoạt động | Chi tiết thu/chi (ACT-04): thẻ tóm tắt (biểu tượng, số tiền lớn, thứ ngày), Đã hoàn/Còn có thể hoàn, Lịch sử thay đổi, "Hoàn tiền khoản này", Sửa/Xóa ngang hàng | Hiện vẫn là màn sửa (có nút Xóa ở cuối); làm cùng bước hoàn tiền/lịch sử |
| Hoạt động | Chip tháng ở danh sách; vuốt dòng để xóa; "Xem tất cả giao dịch" của tài khoản chưa lọc sẵn theo tài khoản | Khoảng ngày trong sheet thay chip tháng; thêm tham số lọc cho tab Hoạt động khi làm chi tiết |
| Hoạt động | Hộp xác nhận xóa (Alert) chưa kiểm được trên web | Thử trên máy thật |
| Cài đặt | Hồ sơ cá nhân (SET-02): sửa họ tên, số điện thoại tùy chọn, ảnh đại diện | Chưa có luồng sửa hồ sơ; cần quyết định có lưu số điện thoại/ảnh không (quyền riêng tư, lưu trữ ảnh) |
| Cài đặt | Bảo mật (SET-03): Đổi mật khẩu kèm "Lần đổi gần nhất", Khóa ứng dụng, Thiết bị và phiên đăng nhập | Quản lý thiết bị/phiên cần backend; hiện khóa ứng dụng nằm ở công tắc sinh trắc |
| Cài đặt | Đổi mật khẩu (SET-04): thanh nhắc, ô nhập lại mật khẩu mới, mắt hiện/ẩn, nút bật khi đủ điều kiện | Làm cùng PasswordField (đã có từ D-74) |
| Cài đặt | Dòng Thông báo; tách Tài sản và Khoản nợ thành hai dòng; ảnh đại diện | Chưa có tính năng thông báo; Tài sản/nợ đang chung một màn |
| Tài sản ròng | Biểu đồ đường có vùng tô (canvas) — hiện là biểu đồ cột; chip lịch sử "Tất cả" | Chưa có thành phần biểu đồ đường; "Tất cả" cần quyết định mốc bắt đầu |
| Tài sản ròng | (đã xử lý ở D-81: danh sách riêng, trạng thái trống) | — |
| Chip danh mục | Mới có biểu tượng ở Thêm/Sửa giao dịch, Ngân sách, Định kỳ, Onboarding | Bộ lọc Hoạt động và báo cáo chưa dùng |

## Thứ tự đề xuất
1. Dùng `PageHeader` cho mọi màn con (sửa được gần như mọi màn).
2. c14 Cài đặt, c04 Hoạt động (kèm lọc theo tài khoản), c07 Ngân sách.
3. c10/c08/c09 (tài sản, nợ, tài sản ròng), c11 Mục tiêu, c13 Gói dịch vụ.
4. c17, c18, c19, c20/c22.
5. Rà bản tối, biến thể B/C và các màn chưa so.
