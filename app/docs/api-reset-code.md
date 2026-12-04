# Hợp đồng dịch vụ gửi mã đặt lại mật khẩu (email/OTP)

Dành cho bên dựng backend/dịch vụ email. Ứng dụng gọi dịch vụ này khi `passwordReset.delivery.mode = http` (production).

## Yêu cầu
```
POST {EXPO_PUBLIC_RESET_DELIVERY_URL}
Content-Type: application/json
```
```json
{
  "email": "nguoidung@example.vn",
  "code": "482913",
  "expiresAt": "2026-12-04T10:10:00.000Z",
  "ttlMinutes": 10
}
```
| Trường | Ý nghĩa |
|---|---|
| `email` | Email đã chuẩn hóa chữ thường; **chỉ gọi khi tài khoản tồn tại** |
| `code` | Mã số, độ dài theo cấu hình (mặc định 6) |
| `expiresAt` | Hết hạn, ISO UTC |
| `ttlMinutes` | Số phút hiệu lực, dùng để ghi vào nội dung thư |

## Phản hồi
- `2xx`: đã nhận (ứng dụng không đọc nội dung). Mọi mã khác hoặc quá thời gian (mặc định 8 giây) coi là lỗi; ứng dụng **không báo lỗi cho người dùng** (tránh lộ email có tồn tại) và cho gửi lại sau 60 giây.

## Việc dịch vụ phải làm
1. **Gửi email** theo mẫu dưới, không ghi mã vào log/URL/analytics; xóa mã sau khi gửi.
2. **Giới hạn tần suất**: theo email, theo IP và toàn cục (ví dụ tối đa 5 thư/giờ/email — số cụ thể do anh chọn, đặt trong cấu hình dịch vụ).
3. **Xác thực nguồn** theo cách dịch vụ chọn (chữ ký, cổng API, mTLS…). Ứng dụng **không chứa khóa bí mật** nên không thể tự xác thực; coi endpoint là công khai và chống lạm dụng ở phía dịch vụ.
4. Chỉ nhận **https** (trừ localhost khi dev).
5. Chống thư rác/gửi hộ: không dùng làm kênh gửi nội dung tùy ý (nội dung thư cố định, chỉ chèn mã và số phút).

## Mẫu nội dung thư (gợi ý, cần duyệt)
Tiêu đề: `Mã xác minh đặt lại mật khẩu PFM`
Nội dung: `Mã xác minh của bạn là {code}. Mã có hiệu lực trong {ttlMinutes} phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`

## Thử nhanh
```bash
curl -X POST "$URL" -H 'Content-Type: application/json' \
  -d '{"email":"a@example.vn","code":"123456","expiresAt":"2026-12-04T10:10:00.000Z","ttlMinutes":10}'
```

## Giới hạn hiện tại (xem [security.md](security.md) R1)
Mã do thiết bị sinh và kiểm tra. Khi có backend sở hữu việc xác minh, hợp đồng này đổi thành: ứng dụng gọi `request` (email) → server sinh/gửi → ứng dụng gọi `verify`/`confirm` (email, mã, mật khẩu mới) tới server; khi đó `code` không còn đi qua thiết bị.
