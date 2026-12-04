# Đóng góp

Áp dụng cho mã nguồn ứng dụng ở `app/`. Quy ước chi tiết: [app/docs/conventions.md](../app/docs/conventions.md).

## Chuẩn bị
Xem [app/README.md](../app/README.md): Node 22+, `npm install` ở `app` và `app/mobile`.

## Quy trình
1. Tạo nhánh từ `main`: `feat/<mô-tả>`, `fix/<mô-tả>`, `docs/<mô-tả>`.
2. Làm theo giai đoạn nhỏ; mỗi giai đoạn có test. Logic mới là hàm thuần có test.
3. Chạy `cd app && npm run check` — phải xanh (tsc, eslint, prettier, vitest).
4. Cập nhật cùng lúc: `CHANGELOG.md` (mục `[Unreleased]`), `CodeTree.md` (file mới), `DEVIATIONS.md` (số D tiếp theo nếu chọn phương án BA chưa nói), và tài liệu trong `app/docs/` nếu đổi hành vi, cấu hình, bảng dữ liệu.
5. Mở Pull Request theo mẫu; cần ít nhất một người duyệt.

## Quy tắc không thương lượng
- Không hard-code giá trị đổi được: đưa vào `@pfm/config`.
- Tiền là số nguyên đơn vị nhỏ nhất.
- Không xóa cứng dữ liệu người dùng.
- Mọi truy vấn ràng buộc `user_id`.
- Chuỗi giao diện qua i18n; chuỗi mới do AI viết đặt `pending: true`.
- Không commit bí mật (`.env`, khóa, thông tin xác thực).

## Thông điệp commit
Dạng `loại(phạm vi): mô tả ngắn` — loại: `feat`, `fix`, `docs`, `refactor`, `test`, `chore`. Thân commit nêu **vì sao** khi không hiển nhiên. Một commit cho một giai đoạn (hoặc một commit chung nếu các giai đoạn dùng chung file tài liệu).

## Migration CSDL
Chỉ thêm vào cuối `MIGRATIONS`, không sửa migration cũ, chỉ cộng thêm (không đổi tên/xóa cột). Cập nhật test đếm phiên bản và `app/docs/data-dictionary.md`. Lý do: không có đường quay lui (xem runbook phát hành).

## Báo lỗ hổng bảo mật
Không mở issue công khai; xem [SECURITY.md](SECURITY.md).
