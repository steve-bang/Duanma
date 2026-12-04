# Quyết định kiến trúc (ADR)

Mỗi mục: bối cảnh → quyết định → hệ quả. Chi tiết giả định nằm ở [DEVIATIONS.md](../DEVIATIONS.md).

## ADR-01 Lưu cục bộ trước, backend sau (D-01)
- **Bối cảnh:** chủ sản phẩm muốn chạy được ngay, chưa dựng hạ tầng; BA ghi PostgreSQL.
- **Quyết định:** SQLite trên máy qua giao diện `SqlDriver`; `domain` không biết hạ tầng.
- **Hệ quả:** đổi sang API/PostgreSQL chỉ thay driver/repo. Chưa có đồng bộ nhiều thiết bị; mất máy là mất dữ liệu nếu không sao lưu (xem ADR-08).

## ADR-02 Tiền là số nguyên đơn vị nhỏ nhất (D-07)
- **Quyết định:** VND lưu đồng, USD lưu cent; quy đổi tỷ giá bằng bigint; cấm số thực (GBR-004).
- **Hệ quả:** không sai số làm tròn tích lũy; cột tiền dùng số nguyên 64 bit khi lên PostgreSQL.

## ADR-03 Xóa mềm, không xóa cứng
- **Quyết định:** `deleted_at`, `voided_at`, `archived`, `status`; nhật ký thay đổi giao dịch ở `audit_log` (D-13).
- **Hệ quả:** khôi phục và kiểm toán được; bản xuất/sao lưu có cả bản ghi đã xóa mềm; cần chính sách xóa vĩnh viễn khi có backend (xem [data-policy.md](data-policy.md)).

## ADR-04 Hàm thuần + view-model có test
- **Quyết định:** tính toán ở `domain` và `mobile/src/logic`; màn hình mỏng.
- **Hệ quả:** hơn 260 test chạy không cần thiết bị; lỗi số liệu bắt được sớm (ví dụ lỗi danh mục thu trong xuất báo cáo).

## ADR-05 Cấu hình động thay vì hằng số (yêu cầu của chủ sản phẩm)
- **Quyết định:** mọi ngưỡng/giới hạn/danh sách đổi được nằm trong `@pfm/config`; `resolveConfig` ghi đè một phần.
- **Hệ quả:** đổi hành vi không sửa logic; cần tài liệu hóa khóa ([configuration.md](configuration.md)).

## ADR-06 Idempotency và khóa lạc quan
- **Quyết định:** giao dịch có `idempotencyKey` (retry không tạo bản thứ hai, kể cả bản đã xóa mềm); sửa dùng `version`.
- **Hệ quả:** an toàn khi bấm lặp/mạng chập chờn; xung đột phiên bản báo `version_conflict`.

## ADR-07 Xác thực trên thiết bị
- **Quyết định:** mật khẩu băm PBKDF2-SHA256 (số vòng cấu hình); phiên trong SecureStore; sinh trắc tùy chọn; khóa tạm khi đăng nhập sai (D-55); không dùng lại 3 mật khẩu gần nhất.
- **Hệ quả:** phù hợp bản local. Khi có backend, chuyển xác thực lên server (xem [security.md](security.md)).

## ADR-08 Sao lưu là JSON do người dùng giữ, khôi phục theo kiểu gộp (D-39, D-60)
- **Quyết định:** xuất JSON (không có mật khẩu/băm); khôi phục gộp theo mã, không ghi đè, nguyên tử.
- **Hệ quả:** chạy lại không nhân đôi, không mất dữ liệu đang có. Bản xuất chưa gồm ngân sách/mục tiêu/quy tắc/danh mục đã xóa mềm.

## ADR-09 Kênh gửi mã chọn theo môi trường build (D-59)
- **Quyết định:** `ResetCodeSender` với chế độ `local`/`http`/`off`; production thiếu cấu hình → `off` (không lộ mã).
- **Hệ quả:** đổi từ demo sang thật bằng biến môi trường, không sửa mã; xem [api-reset-code.md](api-reset-code.md).

## ADR-10 Thư viện biểu đồ: tự dựng bằng View (D-44)
- **Quyết định:** không thêm thư viện đồ họa; cột/nhóm cột tự vẽ, có nhãn truy cập.
- **Hệ quả:** gọn, không phụ thuộc; chưa có biểu đồ đường/tương tác chạm.

## ADR-11 Điều hướng theo design
- **Quyết định:** 5 tab (Tổng quan, Giao dịch, Ngân sách, Báo cáo, Cài đặt); Thêm giao dịch bằng nút nổi (+) (D-57).
- **Hệ quả:** màn `add` vẫn là route trong nhóm tab nhưng ẩn khỏi thanh tab.
