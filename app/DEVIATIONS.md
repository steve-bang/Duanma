# DEVIATIONS và giả định cần chủ sản phẩm duyệt

Ghi lại mọi chỗ lệch tài liệu BA/thiết kế hoặc phải chọn khi tài liệu chưa nói rõ.

| # | Nội dung | Lý do | Ảnh hưởng | Trạng thái |
|---|---|---|---|---|
| D-01 | Công nghệ: monorepo `app/*`, chạy local (lưu cục bộ) giai đoạn đầu, nối hạ tầng khi chuẩn bị phát hành. Lớp domain độc lập hạ tầng. | Yêu cầu của chủ sản phẩm 04/12/2026. Tài liệu BA chốt PostgreSQL (§10) nên hạ tầng sau này dự kiến là backend + PostgreSQL. | Lớp dữ liệu qua interface để thay bằng API sau. | Đã chốt |
| D-02 | Hoàn tiền giảm chi phí ở kỳ của **ngày hoàn**, không phải kỳ của giao dịch gốc. | BA (TXN-BR-025, REP-BR-011) chưa nói kỳ nào. | Hoàn khác tháng với giao dịch gốc: tháng gốc giữ nguyên chi phí, tháng hoàn giảm. | Chờ duyệt |
| D-03 | Hoàn tiền không phải thu nhập (không vào Income). | BA: "không mặc định xem là thu nhập thông thường". | Báo cáo thu nhập không gồm hoàn tiền. | Theo BA |
| D-04 | Lịch trả nợ ước tính mặc định phương pháp **niên kim** (trả đều), có tùy chọn gốc đều. | BA (LIA-BR-015) chỉ nói tách gốc và lãi theo lãi suất đã nhập. | Số liệu lịch trả khác nhau theo phương pháp. | Chờ duyệt |
| D-05 | Dự báo: bật cả "ngân sách còn lại" và "chi tiêu trung bình" thì lấy mức **lớn hơn** mỗi ngày. Ngân sách còn lại chia đều các ngày còn lại trong tháng. | BA (FCS-BR-002) chưa nói cách kết hợp. | Tránh cộng trùng; dự báo thận trọng. | Chờ duyệt |
| D-06 | Tiếp tục quy tắc định kỳ sau tạm dừng không bù các lần bị lỡ trong lúc dừng. | BA (REC-BR-006) chưa nói. | Người dùng không bị sinh hàng loạt giao dịch cũ. | Chờ duyệt |
| D-07 | Tiền lưu dạng số nguyên theo đơn vị nhỏ nhất (VND: đồng; USD: cent), quy đổi tỷ giá bằng bigint. | GBR-004 cấm số thực. | Cột tiền dùng kiểu số nguyên 64 bit khi lên PostgreSQL. | Theo BA |
| D-08 | Chuỗi hiển thị do AI viết gắn `pending: true` trong `app/i18n`. | Quy trình duyệt chữ. | Cần duyệt trước phát hành. | Chờ duyệt |
| D-09 | Sửa/xóa một giao dịch làm số dư tài khoản (không cho âm) rơi xuống dưới 0 **không bị chặn** ở bước xóa; chỉ kiểm tra khi ghi mới hoặc sửa chính giao dịch đó. | BA (TXN-EC-007) chỉ nói chặn khi chuyển/chi vượt số dư. | Có thể xuất hiện số dư âm sau khi xóa khoản thu cũ. Cần quyết định: chặn xóa hay chỉ cảnh báo. | Chờ quyết |
| D-10 | Chưa nạp danh mục mặc định (ngoại trừ ý "Chưa phân loại" mà BA nói là có thể có). | Không bịa danh mục; BA chưa liệt kê danh sách chính thức. | Cần danh sách danh mục mặc định từ chủ sản phẩm. | Cần dữ liệu |
| D-11 | Mật khẩu: tối thiểu 8 ký tự, gồm chữ và số (lấy từ chữ trên màn Đăng ký), đặt trong cấu hình. Băm PBKDF2-SHA256, 210.000 vòng (cấu hình). | BA chỉ nói "hash bằng thuật toán phù hợp". | Trên React Native cần bản băm riêng cùng giao diện `PasswordHasher`. | Chờ duyệt |
| D-12 | Chưa có khóa tài khoản sau nhiều lần đăng nhập sai và chưa có đặt lại mật khẩu qua email (cần backend gửi mail). | Giai đoạn local không có máy chủ. | Làm khi nối hạ tầng. | Hoãn |
| D-13 | Cột `deleted_at` trên bảng nghiệp vụ; nhật ký thay đổi giao dịch ghi vào `audit_log` (trước/sau dạng JSON). | TXN-BR-017, TXN-EC-020. | Nhật ký chưa phủ các thực thể khác (tài khoản, ngân sách…). | Chờ duyệt |

## Giai đoạn 3 (màn hình)
- D-14: Mới làm lát cắt đầu (xác thực, Trang chủ, Hoạt động, Thêm giao dịch, Báo cáo theo danh mục, Hồ sơ, Tài khoản). Chưa làm: Ngân sách, Mục tiêu, Tài sản/Nợ, Giao dịch định kỳ, Dự báo, Gia đình, Premium (cờ mô phỏng) — dịch vụ/logic đã có ở giai đoạn 1–2, còn thiếu màn.
- D-15: (đã xử lý) Báo cáo chọn được tháng (không xem tháng tương lai) và so sánh với tháng liền trước; chưa có so sánh theo khoảng tùy chọn hay theo quý/năm.
- D-16: Thêm giao dịch: ngày nhập gõ tay DD/MM/YYYY (đã đổi theo yêu cầu; chưa có bộ chọn ngày dạng lịch); chưa tạo ngoại tệ/tỷ giá trên UI.
- D-17: Do chưa có danh mục mặc định (D-10), người dùng tự nhập tên danh mục lần đầu ngay trong màn Thêm giao dịch.
- D-18: Số vòng băm mật khẩu trên thiết bị đặt 100.000 (qua cấu hình runtime) để mở app không chậm; cần đo trên máy thật rồi chốt.
- D-19: Chưa có lớp offline/đồng bộ: dữ liệu chỉ ở máy; trạng thái `offline` có sẵn trong UI nhưng chưa được kích hoạt tới khi nối hạ tầng.
- D-20: Sửa giao dịch trên UI chỉ cho số tiền, ngày, ghi chú, danh mục (chi/thu); không đổi tài khoản hoặc loại; hoàn tiền, điều chỉnh, trả nợ chỉ xóa/khôi phục. Cần anh xác nhận có muốn đổi tài khoản khi sửa không.
- D-21: Sửa lỗi múi giờ: "hôm nay" của dịch vụ trước đây lấy theo UTC; nay thiết bị truyền ngày địa phương qua `Clock.today` (GEC-009). Không truyền thì vẫn dùng UTC (mặc định cũ).
- D-22: Tỷ giá chỉ nhập tay về tiền tệ gốc; tỷ giá tự động cần hạ tầng nên để lúc publish.

