# Chính sách dữ liệu người dùng (nội bộ)

Mô tả hành vi **hiện tại** của sản phẩm và các quyết định còn mở. Bản gửi người dùng nằm ở [legal/](legal/). Đây không phải tư vấn pháp lý.

## Dữ liệu thu thập và nơi lưu
| Dữ liệu | Nơi lưu | Ghi chú |
|---|---|---|
| Email, mật khẩu (băm) | SQLite trên máy | Không gửi đi đâu ở bản local |
| Tài khoản, giao dịch, ngân sách, mục tiêu, tài sản/nợ, định kỳ, tỷ giá | SQLite trên máy | Người dùng nhập |
| Phiên, sinh trắc, ẩn số dư, tiến độ Onboarding, hạn mức xuất | SecureStore | |
| Email + mã đặt lại | Gửi tới dịch vụ OTP (chỉ khi cấu hình `http`) | Dịch vụ OTP là bên xử lý dữ liệu: cần ghi trong chính sách |

Ứng dụng hiện **không** có phân tích sử dụng, quảng cáo, hay gửi dữ liệu tài chính ra ngoài. Nếu thêm (analytics, crash report) phải cập nhật tài liệu này và chính sách quyền riêng tư.

## Quyền của người dùng
- **Truy cập/di chuyển:** Cài đặt → Hiển thị, bảo mật và dữ liệu → Xuất dữ liệu (JSON, có cả bản ghi đã xóa mềm).
- **Khôi phục:** Cài đặt → Hiển thị, bảo mật và dữ liệu → Khôi phục từ bản sao lưu (gộp, không ghi đè).
- **Sửa/xóa giao dịch:** xóa mềm, khôi phục được.
- **Xóa tài khoản:** thực chất là vô hiệu hóa (D-40): ẩn danh hóa email (`deleted+<id>@deleted.invalid`), xóa băm mật khẩu, rời nhóm gia đình/dừng chia sẻ. Chủ nhóm còn thành viên khác phải chuyển quyền trước. **Dữ liệu tài chính vẫn nằm trên máy**, không xóa cứng.

## Gia đình (chỉ đọc)
Thành viên thấy số dư và 5 giao dịch gần nhất của tài khoản **được chủ tài khoản chia sẻ**; không thấy tên tài khoản đối ứng; số dư chung không cộng vào tài sản ròng của người xem (D-41).

## Quyết định còn mở (cần chủ sản phẩm/pháp lý)
| # | Câu hỏi | Gợi ý |
|---|---|---|
| P1 | Thời hạn xóa vĩnh viễn dữ liệu sau khi vô hiệu hóa tài khoản | Đặt thời hạn cấu hình (ví dụ 30 ngày) khi có backend; trước đó chỉ ẩn danh hóa |
| P2 | Nhật ký (`audit_log`) giữ bao lâu | Theo thời hạn P1 |
| P3 | Nghĩa vụ theo pháp luật bảo vệ dữ liệu cá nhân Việt Nam: Luật Bảo vệ dữ liệu cá nhân số 91/2025/QH15 và Nghị định 356/2025/NĐ-CP (hiệu lực 01/01/2026, thay Nghị định 13/2023/NĐ-CP), Nghị định 330/2026/NĐ-CP về xử phạt (hiệu lực 19/08/2026). Em tra từ tin tức pháp lý, chưa phải tư vấn | Nhờ luật sư xác nhận nghĩa vụ áp dụng cho mô hình của anh (dữ liệu tài chính, bên xử lý OTP) trước khi lên store |
| P4 | Có thu thập analytics/crash report không | Quyết trước phát hành; nếu có, cần đồng ý rõ ràng và tắt được |
| P5 | Lưu trữ ở nước ngoài khi có backend | Cần xác định máy chủ đặt ở đâu |
| P6 | Dữ liệu người dùng dưới 18 tuổi | Quyết độ tuổi tối thiểu trong Điều khoản |

## Nguyên tắc
Thu thập tối thiểu (GBR); dữ liệu thuộc người dùng; không bán/chia sẻ dữ liệu; không xóa cứng ngoài chính sách đã công bố; mọi thay đổi về dữ liệu phải cập nhật tài liệu này trước khi phát hành.
