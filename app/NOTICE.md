# Thông báo bản quyền và thư viện bên thứ ba

**Giấy phép của mã nguồn PFM: [CẦN QUYẾT ĐỊNH: riêng tư/độc quyền hay mở nguồn; nếu mở thì chọn giấy phép và thêm file `LICENSE`].** Repo chưa có `LICENSE`.

Bản quyền: **[CẦN ĐIỀN: chủ sở hữu, năm]**

## Thư viện chạy trong ứng dụng (từ `mobile/package.json`)
| Thư viện | Phiên bản | Vai trò |
|---|---|---|
| expo, expo-router, expo-constants, expo-linking, expo-status-bar | ~52 / 4 / 17 / 7 / 2 | Nền tảng và điều hướng |
| react, react-native, react-native-screens, react-native-safe-area-context, react-native-svg | 18.3.1 / 0.76.9 / 4.4 / 4.12 / 15.8 | Giao diện |
| expo-sqlite | ~15.1 | CSDL cục bộ |
| expo-secure-store, expo-local-authentication, expo-crypto | 14 / 15 / 14 | Lưu bí mật, sinh trắc, ngẫu nhiên |
| @noble/hashes | ^2.4 | PBKDF2 trên React Native |
| expo-print, expo-sharing, expo-document-picker | 14 / 13 / 12 | Xuất PDF, chia sẻ, chọn tệp |
| expo-font, @expo-google-fonts/inter | 13 / 0.4 | Font Inter |
| lucide-react-native | ^1.87 | Biểu tượng |
| query-string | ^7.1 | Xử lý tham số đường dẫn |

## Công cụ phát triển
TypeScript, ESLint, Prettier, Vitest (gốc `app/package.json`).

## Việc cần làm trước khi phát hành
1. **[CẦN LÀM]** Sinh danh sách giấy phép đầy đủ, gồm thư viện gián tiếp, bằng công cụ như `npx license-checker --production --summary` ở `app/mobile`, rồi rà các giấy phép có điều kiện (copyleft).
2. Font **Inter** theo giấy phép SIL Open Font License 1.1: giữ thông báo bản quyền khi phân phối. **[Xác nhận lại với gói `@expo-google-fonts/inter`]**
3. Tuân thủ điều khoản thương hiệu của Expo/Apple/Google khi dùng tên và biểu tượng.
4. Đặt màn "Giấy phép mã nguồn mở" trong ứng dụng nếu giấy phép yêu cầu ghi nhận.
