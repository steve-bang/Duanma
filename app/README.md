# PFM — ứng dụng quản lý tài chính cá nhân (Việt Nam)

Ứng dụng di động (iOS/Android) quản lý thu chi, ngân sách, mục tiêu, tài sản/nợ, giao dịch định kỳ, dự báo dòng tiền và gia đình. Tiền tệ gốc VND. Giai đoạn hiện tại chạy **cục bộ** (SQLite trên máy), chưa có backend.

## Yêu cầu môi trường
- Node.js 22 trở lên (test dùng `node:sqlite`).
- npm. Để chạy app: Expo Go hoặc simulator/emulator (Expo SDK 52).

## Cài đặt và chạy
```bash
cd app
npm install                     # domain, config, data, i18n (workspaces)
cd mobile && npm install        # mobile có node_modules riêng, không nằm trong workspaces
npx expo start                  # hoặc: npm run ios / npm run android
```
Token thiết kế sinh từ `ds/tokens.json`: `node mobile/scripts/gen-tokens.mjs` (không sửa tay `tokens.generated.ts`).

## Kiểm tra chất lượng
```bash
cd app && npm run check         # tsc -b + typecheck mobile, eslint, prettier --check, vitest
```
Phải xanh trước khi commit. Cổng này gồm kiểm tra kiểu, lint, định dạng và toàn bộ test.

## Bản đồ tài liệu
| Tài liệu | Nội dung |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Kiến trúc các tầng, luồng dữ liệu |
| [docs/conventions.md](docs/conventions.md) | Quy ước code bắt buộc |
| [docs/adr.md](docs/adr.md) | Quyết định kiến trúc đã chốt |
| [docs/data-dictionary.md](docs/data-dictionary.md) | Bảng dữ liệu, migration, quy tắc |
| [docs/configuration.md](docs/configuration.md) | Mọi khóa cấu hình và cờ tính năng |
| [docs/security.md](docs/security.md) | Mô hình đe dọa, rủi ro đã biết |
| [docs/data-policy.md](docs/data-policy.md) | Chính sách dữ liệu người dùng (nội bộ) |
| [docs/release-runbook.md](docs/release-runbook.md) | Quy trình phát hành, quay lui |
| [docs/api-reset-code.md](docs/api-reset-code.md) | Hợp đồng dịch vụ email/OTP |
| [docs/device-test-checklist.md](docs/device-test-checklist.md) | Kiểm thử trên máy thật |
| [docs/traceability.md](docs/traceability.md) | Truy vết yêu cầu → màn hình → mã → test |
| [docs/roadmap.md](docs/roadmap.md) | Việc đã xong, đang chờ, tồn đọng |
| [docs/faq.md](docs/faq.md) | Câu hỏi thường gặp của người dùng |
| [docs/legal/](docs/legal/) | Bản nháp chính sách quyền riêng tư, điều khoản (cần luật sư duyệt) |
| [DEVIATIONS.md](DEVIATIONS.md) | Giả định và chỗ lệch cần duyệt (D-01…) |
| [CHANGELOG.md](CHANGELOG.md), [CodeTree.md](CodeTree.md) | Thay đổi; danh sách file |
