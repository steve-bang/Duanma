# Môi trường

Ba môi trường theo hồ sơ build. Hiện chưa có `eas.json`; bảng dưới là thiết kế đề xuất (xem [release-runbook.md](release-runbook.md)).

| | development | preview (thử nội bộ) | production |
|---|---|---|---|
| Mục đích | Phát triển, demo | Tester nội bộ, QA | Người dùng thật |
| Cách chạy | `npx expo start` / build dev | Build nội bộ (TestFlight/Internal testing) | Build cửa hàng |
| Dữ liệu | CSDL cục bộ trên máy dev | CSDL cục bộ trên máy tester | CSDL cục bộ trên máy người dùng |
| `passwordReset.delivery` | `local` (hiện mã trên máy) | `local` nếu đặt `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE=1`, hoặc `http` tới dịch vụ thử | `http` (bắt buộc) |
| `EXPO_PUBLIC_RESET_DELIVERY_URL` | trống | URL dịch vụ **thử** (nếu dùng) | URL dịch vụ **thật** |
| `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE` | không cần | `1` (nếu cần) | **không đặt** |
| `premiumMock` | true | true/false theo kịch bản thử | quyết định trước phát hành |
| Định danh app | có hậu tố `.dev` (đề xuất) | có hậu tố `.preview` (đề xuất) | `[CẦN CHỐT]` |

## Quy tắc
1. Không dùng chung dữ liệu hay khóa giữa các môi trường. Mỗi môi trường có dịch vụ OTP/email riêng (hoặc ít nhất khóa/endpoint riêng).
2. Biến `EXPO_PUBLIC_*` **được nhúng vào gói ứng dụng** và ai cũng đọc được: **không đặt bí mật** (khóa API, mật khẩu) vào đó. Endpoint OTP là công khai và phải tự chống lạm dụng.
3. Bí mật thật (nếu sau này có: khóa ký, khóa dịch vụ) lưu trong EAS secrets / trình quản lý bí mật, không trong git. Ghi **ai giữ** trong bảng dưới.
4. Build production luôn qua cổng kiểm của runbook; không đổi cấu hình tay trên máy cá nhân.

## Sổ đăng ký bí mật và quyền truy cập
| Mục | Môi trường | Người giữ | Nơi lưu | Quy trình thu hồi/xoay |
|---|---|---|---|---|
| Tài khoản Apple Developer | production | **[CẦN ĐIỀN]** | | |
| Tài khoản Google Play | production | **[CẦN ĐIỀN]** | | |
| Tài khoản Expo/EAS | tất cả | **[CẦN ĐIỀN]** | | |
| Khóa ký Android (keystore) | production | **[CẦN ĐIỀN]** | EAS hoặc két an toàn, **sao lưu ngoại tuyến** | Mất khóa = không cập nhật được ứng dụng |
| Dịch vụ email/OTP | từng môi trường | **[CẦN ĐIỀN]** | | |

## Cấu hình ghi đè
`resolveConfig` ghi đè ở `AppRuntime`. Khi có remote config, ghi vào đây nguồn, cách ký/xác thực và cách quay lui cấu hình. Danh sách khóa: [configuration.md](configuration.md).
