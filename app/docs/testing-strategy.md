# Chiến lược kiểm thử

## Nguyên tắc
Logic nghiệp vụ là **hàm thuần** nên kiểm thử tự động nhanh và không cần thiết bị. Phần phụ thuộc thiết bị (font, bàn phím, sinh trắc, chọn tệp, PDF) kiểm thử tay theo [device-test-checklist.md](device-test-checklist.md).

## Các lớp
| Lớp | Công cụ | Vị trí | Phủ gì |
|---|---|---|---|
| Domain | Vitest | `domain/test` | Tiền, sổ cái, báo cáo, ngân sách, mục tiêu, định kỳ, dự báo, tài sản ròng, nợ, gia đình, tỷ giá |
| Data | Vitest + `node:sqlite` trong bộ nhớ | `data/test` | Migration, Repos, Service, xác thực (khóa tạm, lịch sử mật khẩu, mã đặt lại), xuất/khôi phục |
| View-model | Vitest | `mobile/test` | `mobile/src/logic/*`: biểu mẫu, báo cáo, xuất CSV/HTML, onboarding, quên mật khẩu, chọn kênh gửi mã |
| Kiểu và lint | `tsc -b`, ESLint, Prettier | toàn repo | Kiểu chặt, phong cách |
| Giao diện/thiết bị | Thử tay | checklist | Hiển thị, tương tác, hiệu năng, trợ năng |

Chạy tất cả: `cd app && npm run check` (hiện 38 file, 267 test).

## Quy tắc viết test
1. **Mỗi quy tắc nghiệp vụ một test**, đặt tên mô tả hành vi bằng tiếng Việt (ví dụ "chạy lại không nhân đôi").
2. **Test cả đường lỗi**: đầu vào sai, dữ liệu thiếu, trùng, thuộc người khác, số tiền không nguyên.
3. **Không ghép nối với thời gian thật**: dùng `clock()` giả (`data/test/helpers.ts`) và truyền `nowIso`.
4. **Dữ liệu dựng bằng service** (`setup()`, `seed()`), không chèn SQL tay trừ khi cố ý tạo trạng thái hỏng.
5. **Kiểm thử tính nguyên tử:** khi một thao tác ghi nhiều bảng, thêm test lỗi giữa chừng và khẳng định không thay đổi gì.
6. **Đối chiếu độc lập:** số liệu báo cáo/xuất đối chiếu với công thức domain, không tự tính lại bằng cùng đoạn mã. (Test xuất báo cáo từng bắt lỗi danh mục thu nhờ cách này.)
7. Test `fetch`/dịch vụ ngoài bằng đối tượng giả được tiêm vào (xem `reset-delivery.test.ts`).
8. Lỗi tìm thấy ở production hoặc khi thử tay → viết test hồi quy trước khi sửa.

## Không phủ bằng test tự động (cần thử tay)
Hiển thị font Inter trên Android; PDF/CSV mở trong ứng dụng khác; bộ chọn tệp; Face ID/vân tay; bàn phím che ô nhập; lớp che quyền riêng tư; hiệu năng với dữ liệu lớn; VoiceOver/TalkBack.

## Khoảng trống đã biết và hướng bổ sung
- Chưa có kiểm thử giao diện tự động (ví dụ React Native Testing Library, Maestro/Detox cho luồng chính). Đề xuất thêm sau khi ổn định: đăng ký → onboarding → thêm giao dịch → báo cáo → xuất → khôi phục.
- Chưa có kiểm thử hiệu năng tự động: thêm kịch bản dữ liệu lớn (10.000+ giao dịch) cho `Repos` và báo cáo.
- Chưa đo độ phủ mã; có thể bật `vitest --coverage` làm tham khảo, không coi là mục tiêu.

## Cổng chất lượng trước khi gộp/phát hành
1. `npm run check` xanh.
2. Mục liên quan của checklist máy thật đã chạy khi đổi giao diện/thiết bị.
3. Migration: kiểm thử nâng từ bản trước với dữ liệu thật (runbook mục 2).
