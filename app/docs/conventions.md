# Quy ước code

Các quy tắc này đã áp dụng xuyên suốt; đổi quy tắc phải ghi vào DEVIATIONS.

## Bắt buộc
1. **Không hard-code giá trị đổi được** (ngưỡng, giới hạn, số lần, thời gian, danh sách). Đưa vào `@pfm/config`; ghi khóa vào [configuration.md](configuration.md).
2. **Tiền là số nguyên** đơn vị nhỏ nhất. Không `number` thực, không làm tròn ngầm.
3. **Không xóa cứng dữ liệu người dùng.** Dùng `deleted_at` (xóa mềm), `voided_at` (hủy), `archived` (lưu trữ), `status`. Mọi truy vấn lọc `deleted_at IS NULL` trừ khi cần bản đầy đủ (xuất, khôi phục).
4. **Mọi truy vấn ràng buộc `user_id`** qua `Repos`; không truy cập chéo người dùng.
5. **Logic tính toán là hàm thuần** ở `domain` hoặc `mobile/src/logic`, có test; màn hình chỉ ghép nối.
6. **Không bịa dữ liệu nghiệp vụ.** Chỗ BA chưa nói: chọn phương án hợp lý, ghi `D-xx` vào DEVIATIONS, đánh dấu cần duyệt.
7. **Chuỗi hiển thị qua i18n** (`t`, `tf`). Chuỗi do AI viết đặt `pending: true` cho tới khi người duyệt chuyển sang `false`.
8. **Thao tác ghi từ giao diện** bọc `useActionError` để lỗi nghiệp vụ hiện thông báo thay vì làm sập màn hình.
9. **Ghi nhiều bảng cùng lúc** trong `repos.atomic(...)` (một giao dịch DB).
10. **Khóa lạc quan** (`version`) khi sửa; **khóa chống trùng** (`idempotencyKey`) khi tạo giao dịch.

## Phong cách
- TypeScript chặt; Prettier (`singleQuote`, `printWidth 100`, `trailingComma all`); ESLint. Chạy `npm run format:write` trước khi commit.
- Mỗi file có chú thích đầu: Mục đích, Quy tắc liên quan (mã BR), Phụ thuộc. Hàm công khai có chú thích tiếng Việt: làm gì, tham số, lỗi ném.
- Tên mã nguồn tiếng Anh; chú thích và chuỗi tiếng Việt.
- Giao diện: màu/khoảng cách/chữ lấy từ token qua `useTheme`; vùng chạm tối thiểu 44pt; có `accessibilityLabel`/`accessibilityRole`; không truyền thông tin chỉ bằng màu.

## Quy trình làm việc
- Làm theo giai đoạn nhỏ, mỗi giai đoạn có test; lỗi tìm thấy qua test thì sửa rồi ghi lại.
- Cổng chất lượng: `npm run check` xanh (tsc, eslint, prettier, vitest).
- Cập nhật cùng lúc: `CHANGELOG.md` (mục [Unreleased]), `CodeTree.md`, `DEVIATIONS.md` (số D tiếp theo).
- Commit theo giai đoạn, thông điệp rõ ràng; không commit bí mật (`.env`, khóa, thông tin xác thực).

## Thêm migration
Thêm phần tử mới vào cuối `MIGRATIONS` (số phiên bản tăng dần, không sửa migration cũ), cập nhật test đếm phiên bản và [data-dictionary.md](data-dictionary.md).

## Thêm cấu hình
Thêm kiểu vào `AppConfig`, giá trị vào `defaultConfig`, gộp trong `resolveConfig` nếu là đối tượng lồng nhau, ghi vào [configuration.md](configuration.md).
