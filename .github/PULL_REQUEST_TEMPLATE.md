## Mô tả
<!-- Thay đổi gì và vì sao. Nêu quy tắc BA liên quan (mã BR) nếu có. -->

## Loại thay đổi
- [ ] Tính năng  - [ ] Sửa lỗi  - [ ] Tài liệu  - [ ] Tái cấu trúc  - [ ] Hạ tầng

## Checklist
- [ ] `cd app && npm run check` xanh (tsc, eslint, prettier, vitest)
- [ ] Có test cho logic mới/đã sửa
- [ ] Không hard-code giá trị đổi được (đã đưa vào `@pfm/config` và ghi `docs/configuration.md`)
- [ ] Tiền là số nguyên đơn vị nhỏ nhất; không xóa cứng dữ liệu; truy vấn ràng buộc `user_id`
- [ ] Chuỗi giao diện qua i18n; chuỗi mới `pending: true`
- [ ] Migration chỉ cộng thêm; đã cập nhật test phiên bản và `docs/data-dictionary.md`
- [ ] Cập nhật `CHANGELOG.md`, `CodeTree.md`
- [ ] Chỗ lệch/giả định mới đã ghi `DEVIATIONS.md` (D-…)
- [ ] Đổi hành vi bảo mật/dữ liệu: đã cập nhật `docs/security.md`, `docs/data-policy.md`
- [ ] Không commit bí mật

## Cần thử trên máy thật?
<!-- Nếu có, ghi mục trong docs/device-test-checklist.md cần chạy lại. -->
