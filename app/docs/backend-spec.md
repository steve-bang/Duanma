# Đặc tả backend (đề xuất)

**Đây là đề xuất thiết kế, chưa phải cam kết.** Các điểm cần chủ sản phẩm quyết định đánh dấu **[QUYẾT ĐỊNH]**. Mục tiêu: nối backend mà **không đổi `domain`**; thay phần `data` (xem [architecture.md](architecture.md), ADR-01).

## 1. Phạm vi
- Xác thực và phiên do server sở hữu (kể cả OTP, thay R1 trong [security.md](security.md)).
- Lưu trữ dữ liệu người dùng (PostgreSQL theo BA) và **đồng bộ nhiều thiết bị**.
- Gửi email/OTP (thay dịch vụ POST đơn giản ở [api-reset-code.md](api-reset-code.md)).
- Thanh toán/gói Premium thật; nhà cung cấp **[QUYẾT ĐỊNH]**.
- Gia đình: chia sẻ thật giữa thiết bị khác nhau.

## 2. Nguyên tắc kế thừa từ bản local
| Nguyên tắc | Ở server |
|---|---|
| Tiền là số nguyên đơn vị nhỏ nhất | Cột `BIGINT`; quy đổi bằng số nguyên |
| Không xóa cứng | Giữ `deleted_at`, `voided_at`, `archived`, `status` |
| Khóa lạc quan | Cột `version`; sửa kèm `expected_version`, lệch → `409 version_conflict` |
| Khóa chống trùng | `idempotency_key` duy nhất theo người dùng; thử lại trả bản đã có |
| Ràng buộc người dùng | Mọi truy vấn theo `user_id` của token, không tin `user_id` từ client |
| ID sinh ở client (UUIDv7) | Server chấp nhận ID client để hỗ trợ ghi ngoại tuyến rồi đồng bộ |
| Quy tắc nghiệp vụ | **Server kiểm tra lại** bằng cùng thư viện `domain` (chạy Node) — không tin client |

## 3. Kiến trúc đề xuất
```
App (SqlDriver cục bộ + hàng đợi thay đổi) ⇄ HTTPS API ⇄ Dịch vụ (domain + Repos) ⇄ PostgreSQL
                                                  └→ Dịch vụ email/OTP, thanh toán
```
Lớp `domain` dùng chung gói `@pfm/domain`; `Repos` có bản PostgreSQL cài giao diện tương đương. Ngôn ngữ/khung server **[QUYẾT ĐỊNH]** (gợi ý Node/TypeScript để dùng lại `domain`).

## 4. API (mức tài nguyên)
Tiền tố `/v1`, JSON, https, tiếng Việt cho thông báo hiển thị qua mã lỗi (client dịch).

### Xác thực
| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| POST | `/auth/register` | email, mật khẩu |
| POST | `/auth/login` | trả access token ngắn hạn + refresh token; khóa tạm phía server |
| POST | `/auth/refresh`, `/auth/logout` | |
| POST | `/auth/password/forgot` | `{email}` → luôn 202 (không lộ tài khoản); server sinh và gửi mã |
| POST | `/auth/password/verify` | `{email, code}` |
| POST | `/auth/password/reset` | `{email, code, newPassword}`; áp lịch sử mật khẩu |
| POST | `/auth/password/change` | đã đăng nhập |
| DELETE | `/account` | vô hiệu hóa tài khoản theo [data-policy.md](data-policy.md) |

### Dữ liệu (cùng mẫu cho mỗi tài nguyên)
Tài nguyên: `accounts`, `categories`, `transactions`, `budgets`, `goals` (+ `contributions`), `assets` (+ `valuations`), `liabilities` (+ `changes`), `recurring-rules` (+ `occurrences`), `fx-rates`, `family/*`.
| Phương thức | Mô tả |
|---|---|
| `GET /resource?updated_since=<cursor>&limit=` | Danh sách phân trang theo con trỏ, gồm bản đã xóa mềm |
| `GET /resource/{id}` | |
| `PUT /resource/{id}` | Tạo/sửa với ID client; kèm `expected_version` khi sửa |
| `POST /transactions` | Có `Idempotency-Key` |
| `POST /resource/{id}/void` hoặc `/archive`… | Thao tác nghiệp vụ thay vì DELETE |
Không có `DELETE` xóa cứng cho dữ liệu người dùng.

### Đồng bộ gộp
`POST /sync` nhận lô thay đổi từ hàng đợi của client (mỗi thay đổi có `id`, `type`, `expected_version`, `payload`, `idempotency_key`) và trả: các thay đổi đã áp dụng, xung đột, và con trỏ mới. Mỗi lô chạy trong một giao dịch DB theo từng thực thể liên quan (ví dụ chuyển khoản gồm cả phí).

### Lỗi
Dạng `{ "code": "version_conflict" | "invalid_input" | "permission_denied" | "not_found" | "rate_limited" | ..., "detail": "...", "field": "..." }` — **dùng lại mã của `DomainError`** để client ánh xạ sang chuỗi i18n như hiện nay.

## 5. Xung đột và ngoại tuyến **[QUYẾT ĐỊNH]**
Gợi ý: ghi ngoại tuyến trước (như hiện nay) vào hàng đợi; khi có mạng gửi lô.
- Sửa cùng bản ghi từ hai máy: `version_conflict` → giữ bản server, hiện cho người dùng chọn giữ/ghi đè (giống cách xử lý hiện tại).
- Số dư luôn **tính lại** từ giao dịch, không đồng bộ số dư.
- Quy tắc cần kiểm tra lại ở server: không vượt số dư (nếu không cho âm), liên kết hoàn tiền/trả nợ, giới hạn gói.

## 6. Bảo mật
Mật khẩu băm Argon2id (hoặc PBKDF2 số vòng cao) phía server; token ngắn hạn + làm mới xoay vòng; TLS; giới hạn tần suất theo tài khoản/IP/thiết bị; khóa tạm đăng nhập; OTP lưu băm, hết hạn, dùng một lần, giới hạn lần thử; nhật ký bảo mật không chứa mật khẩu/mã/số dư; mã hóa dữ liệu khi lưu; sao lưu máy chủ và kiểm thử khôi phục; kiểm thử xâm nhập trước khi mở. Xem [security.md](security.md).

## 7. Quyền riêng tư và vận hành
- Nơi đặt máy chủ, nhà cung cấp, chuyển dữ liệu ra nước ngoài **[QUYẾT ĐỊNH]** — liên quan [data-policy.md](data-policy.md) P1, P3, P5.
- Thời hạn giữ dữ liệu đã vô hiệu hóa, xóa vĩnh viễn **[QUYẾT ĐỊNH]**.
- Giám sát, cảnh báo, SLA, sao lưu và khôi phục: **[CẦN ĐIỀN]**; quy trình sự cố: [incident-response.md](incident-response.md).
- Phiên bản API: chỉ **thêm**, không phá vỡ; client cũ phải dùng được ít nhất **[QUYẾT ĐỊNH]** phiên bản.

## 8. Ánh xạ từ mã hiện tại
| Hôm nay | Khi có backend |
|---|---|
| `SqlDriver` + `Repos` cục bộ | Giữ làm bộ nhớ đệm/ngoại tuyến; thêm lớp đồng bộ |
| `AuthService` trên máy | Gọi `/auth/*`; bỏ băm/khóa phía thiết bị |
| `createResetSender` (`http`) | Thay bằng gọi `/auth/password/*` |
| Xuất/khôi phục JSON | Giữ làm sao lưu cá nhân; thêm nhập từ máy sang server |
| `premiumMock` | Trạng thái gói từ server |
| `restoreUserData` | Có thể tái dùng khi nhập dữ liệu cũ lên server |

Kế hoạch chuyển dữ liệu: [migration-to-backend.md](migration-to-backend.md).
