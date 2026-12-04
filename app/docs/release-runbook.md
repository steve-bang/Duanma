# Quy trình phát hành

Chưa có cấu hình build/phát hành trong repo (không có `eas.json`; `bundleIdentifier` và `package` đang là `vn.example.pfm`). Quy trình dưới đây dùng **EAS Build/Submit của Expo** làm đề xuất; đổi nếu anh chọn cách khác. Mục đánh dấu **[ANH]** là việc cần chủ sản phẩm làm bên ngoài mã nguồn.

## 0. Chuẩn bị một lần
1. **[ANH]** Tài khoản Apple Developer và Google Play Console; tài khoản Expo.
2. **[ANH]** Chốt định danh ứng dụng thật, thay `vn.example.pfm` trong `mobile/app.json` (iOS `bundleIdentifier`, Android `package`) — đổi sau khi phát hành rất khó.
3. **[ANH]** Dựng dịch vụ email/OTP theo [api-reset-code.md](api-reset-code.md).
4. Thêm `mobile/eas.json` với 3 hồ sơ: `development`, `preview` (nội bộ), `production`.
5. Biểu tượng, màn chào, ảnh chụp màn hình cửa hàng, mô tả, chính sách quyền riêng tư (xem [legal/](legal/)), phân loại độ tuổi, khai báo thu thập dữ liệu (Apple Privacy Nutrition Label, Google Data safety).

## 1. Biến môi trường theo hồ sơ build
| Hồ sơ | `EXPO_PUBLIC_RESET_DELIVERY_URL` | `EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE` |
|---|---|---|
| development | để trống | không cần (dev tự hiện mã) |
| preview (thử nội bộ) | để trống | `1` (cho tester thấy mã) |
| production | `https://…` (bắt buộc) | **không đặt** |

Đặt bằng EAS env/secrets, không ghi vào mã nguồn.

## 2. Cổng trước khi build production
- [ ] `cd app && npm run check` xanh.
- [ ] Hoàn tất [device-test-checklist.md](device-test-checklist.md) trên iOS và Android thật.
- [ ] `premiumMock` quyết định (xem [configuration.md](configuration.md)); nếu chưa có thanh toán, ghi rõ hành vi trong mô tả.
- [ ] Chuỗi i18n không còn `pending: true` (chạy `pendingKeys()`), trừ chuỗi đã chấp nhận.
- [ ] Cập nhật `version` trong `app.json`; chuyển mục `[Unreleased]` của `CHANGELOG.md` sang số phiên bản.
- [ ] Không còn `localResetCode`/chế độ `local` ở bản production (build thử: màn quên mật khẩu **không** hiện mã).
- [ ] Kiểm tra migration: cài bản trước rồi nâng lên bản mới với dữ liệu thật (xem mục 5).
- [ ] Rà soát [security.md](security.md) rủi ro R1–R8, ghi lại rủi ro chấp nhận.

## 3. Build và gửi
```bash
cd app/mobile
eas build --profile production --platform all
eas submit --platform ios      # TestFlight trước
eas submit --platform android  # kênh nội bộ/closed testing trước
```
Phát hành theo giai đoạn: TestFlight/closed testing → phát hành từng phần (phased release/staged rollout, ví dụ 10% → 50% → 100%) khi theo dõi ổn.

## 4. Sau phát hành
- Theo dõi lỗi, đánh giá, email hỗ trợ trong 48 giờ đầu.
- Gắn thẻ git `vX.Y.Z` và ghi CHANGELOG.

## 5. Quay lui (rollback)
- **Mã/giao diện:** dừng staged rollout; đẩy bản vá với số build cao hơn (cửa hàng không cho hạ số phiên bản). Hạ cấp thủ công không khả thi với người dùng cuối.
- **Cơ sở dữ liệu:** migration chỉ tiến, **không có đường quay lui**. Hạ ứng dụng về bản cũ trên CSDL đã nâng sẽ lỗi hoặc hỏng dữ liệu. Vì vậy:
  - Mọi migration phải **cộng thêm** (thêm bảng/cột có mặc định), không đổi tên/xóa cột trong cùng phiên bản.
  - Muốn bỏ tính năng thì tắt bằng cờ tính năng (`featureFlags`), không hạ phiên bản.
  - Trước bản có migration, nhắc người dùng xuất sao lưu; khôi phục theo [data-policy.md](data-policy.md).
- **Cấu hình:** dịch vụ OTP lỗi → có thể đổi URL/tắt bằng cấu hình, nhưng biến `EXPO_PUBLIC_*` nhúng lúc build nên cần build lại; cân nhắc remote config để đổi nóng.

## 6. Việc làm đều đặn
Cập nhật Expo SDK theo nhịp của Expo; chạy `npm audit`; rà soát chính sách cửa hàng mỗi năm.
