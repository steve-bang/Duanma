# Trợ năng

Mục tiêu: dùng được với trình đọc màn hình, chữ lớn, độ tương phản tốt, thao tác bằng một tay. Chuẩn tham chiếu: **WCAG 2.2 mức AA** (điều chỉnh cho ứng dụng di động). Bản này ghi **thực tế đã làm** và **chưa kiểm chứng**.

## Đã áp dụng trong mã
| Hạng mục | Cách làm |
|---|---|
| Vùng chạm | Tối thiểu 44pt (`MIN_TOUCH = 44`); nút nổi 56pt |
| Nhãn nút chỉ có icon | `IconButton`, `Fab` bắt buộc `accessibilityLabel` |
| Vai trò | `accessibilityRole` cho tiêu đề (`header`), nút, cảnh báo (`alert`) |
| Chữ co giãn | Theo cỡ chữ hệ thống |
| Màu | Từ token sáng/tối; thu/chi/chuyển khoản có màu riêng **nhưng số tiền kèm dấu +/−**, không chỉ dựa vào màu |
| Biểu đồ | Tự vẽ bằng View, có nhãn truy cập tóm tắt từng cột (D-44) |
| Lỗi | Hiển thị cạnh ô lỗi, thông báo bằng `accessibilityLiveRegion="polite"` ở nơi có thể |
| Đếm ngược/quy tắc mật khẩu | Dùng ký hiệu ✓ ○ ✕ cùng chữ, không chỉ màu |
| Chế độ tối | Hỗ trợ sáng/tối/theo hệ thống |
| Ẩn số dư | Tùy chọn, ảnh hưởng cả trình đọc màn hình (số bị che) |

## Quy tắc khi thêm giao diện
1. Mọi thành phần chạm được ≥ 44×44pt, có vai trò và nhãn.
2. Không dùng màu làm cách duy nhất truyền thông tin.
3. Tương phản chữ/nền ≥ 4,5:1 (chữ thường) và ≥ 3:1 (chữ lớn, biểu tượng quan trọng) — dùng token đã có; token mới phải kiểm tra cả sáng và tối.
4. Thứ tự đọc hợp lý; nhóm thông tin liên quan trong một `Card`.
5. Thông báo thay đổi động (lỗi, kết quả) qua vùng live hoặc `accessibilityRole="alert"`.
6. Không phụ thuộc cử chỉ phức tạp; luôn có nút thay thế.
7. Chuỗi ngắn gọn, ngôn ngữ đơn giản (xem `ux-writing` trong quy trình duyệt chuỗi).

## Chưa kiểm chứng / khoảng trống
- Chưa thử với VoiceOver và TalkBack thật (mục trong [device-test-checklist.md](device-test-checklist.md)).
- Chưa đo tương phản từng cặp token; cần rà bằng công cụ.
- Chưa kiểm tra với cỡ chữ hệ thống lớn nhất trên màn hình nhỏ.
- Chưa có chế độ giảm chuyển động (nếu sau này thêm hoạt ảnh, phải tôn trọng cài đặt hệ thống).
- Biểu đồ: người dùng đọc màn hình có bảng thay thế (chuyển biểu đồ/bảng ở Báo cáo) — cần xác nhận trải nghiệm thực tế.

## Kiểm thử
Mỗi phiên bản: chạy mục "Trợ năng" của checklist máy thật; mỗi màn mới: tự duyệt bằng danh sách ở trên.
