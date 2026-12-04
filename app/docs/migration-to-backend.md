# Chuyển dữ liệu từ máy lên backend (đề xuất)

**Đề xuất kế hoạch, chưa triển khai.** Áp dụng khi [backend-spec.md](backend-spec.md) được duyệt. Điểm cần quyết đánh dấu **[QUYẾT ĐỊNH]**.

## Bài toán
Người dùng bản local có dữ liệu chỉ nằm trên máy (SQLite). Khi ra bản có backend phải: (1) không mất dữ liệu, (2) không nhân đôi, (3) cho dùng được ngay cả khi họ không muốn lên máy chủ, (4) xử lý nhiều máy cũ khác nhau của cùng một người.

## Nguyên tắc
1. **Người dùng đồng ý rõ ràng** trước khi dữ liệu rời khỏi máy (cập nhật chính sách quyền riêng tư và khai báo cửa hàng — xem [store-listing.md](store-listing.md)).
2. **Sao lưu bắt buộc trước khi chuyển:** tự động tạo tệp xuất cục bộ; chỉ tiếp tục khi người dùng xác nhận đã có bản sao lưu hoặc từ chối.
3. **Chuyển theo cách idempotent:** ID bản ghi là UUIDv7 sinh ở client nên gửi lại không nhân đôi (máy chủ dùng `PUT` theo ID và `idempotency_key`).
4. **Không đổi dữ liệu cục bộ cho tới khi server xác nhận** toàn bộ; lỗi giữa chừng thì tiếp tục được từ chỗ dừng.
5. **Không xóa cứng** dữ liệu cục bộ sau khi chuyển; để người dùng tự xóa/gỡ app.

## Luồng đề xuất
```
Bản app mới mở lần đầu → phát hiện CSDL local có dữ liệu
  → màn giới thiệu: "Đồng bộ để dùng nhiều thiết bị" [Đồng ý / Để sau]
  → (Đồng ý) tạo bản sao lưu cục bộ → đăng nhập/đăng ký tài khoản server
  → gửi theo thứ tự phụ thuộc (xem dưới), có thanh tiến độ, tiếp tục được
  → server xác nhận → đánh dấu "đã đồng bộ" (cờ theo người dùng) → bật đồng bộ liên tục
  → (Để sau) tiếp tục chạy local, nhắc lại theo cấu hình
```

### Thứ tự gửi (tôn trọng khóa ngoại)
`accounts` → `categories` (riêng) → `fx-rates` → `assets`, `liabilities` → `transactions` → `budgets`, `goals` → `contributions`, `valuations`, `changes` → `recurring-rules` → `occurrences` → `family` (xử lý riêng, xem dưới). Gửi theo lô giới hạn kích thước (**[QUYẾT ĐỊNH]** kích thước lô, đặt trong cấu hình).

## Xử lý tình huống
| Tình huống | Cách xử lý đề xuất |
|---|---|
| **Một người, một máy** | Luồng trên |
| **Một người, nhiều máy local cũ** | Máy nào đồng bộ trước thành bản gốc; máy sau thấy server đã có dữ liệu → hỏi: *gộp* (dùng cơ chế gộp theo ID như khôi phục, [data-dictionary.md](data-dictionary.md)) hoặc *bỏ dữ liệu máy này*. Mặc định đề xuất **gộp**, không ghi đè |
| **Email đã có trên server** | Yêu cầu đăng nhập (không tạo trùng); không tự gộp hai danh tính |
| **Dữ liệu hỏng/không hợp lệ ở máy** | Server từ chối bản ghi sai kèm mã lỗi; ghi lại danh sách, đồng bộ phần hợp lệ, cho người dùng xuất bản lỗi để hỗ trợ ([support-playbook.md](support-playbook.md)) |
| **Hủy giữa chừng/mất mạng** | Tiếp tục từ lô chưa xác nhận; idempotent nên không trùng |
| **Người dùng từ chối đồng bộ** | Vẫn dùng local; tính năng cần server (nhiều máy, gia đình thật) bị tắt rõ ràng |
| **Gia đình (local chỉ có trong máy)** | Nhóm/chia sẻ ở bản local chỉ có ý nghĩa trên một máy; **[QUYẾT ĐỊNH]** có chuyển lên không hay yêu cầu tạo lại lời mời |
| **Mật khẩu** | Không chuyển băm cũ lên server; buộc **đặt mật khẩu phía server** (đăng nhập bằng mật khẩu cũ trên máy rồi đặt/xác nhận mật khẩu cho server) |
| **Tài khoản đã vô hiệu hóa ở local** | Không chuyển |

## Kiểm tra sau chuyển
- Đối chiếu số lượng theo từng nhóm (client/server) và **tổng số dư theo tài khoản** tính lại từ giao dịch.
- Kiểm tra mẫu ngẫu nhiên giao dịch (số tiền, ngày, danh mục).
- Chỉ khi khớp mới ghi nhận `đã đồng bộ`; không khớp → giữ local, báo hỗ trợ.

## Kiểm thử trước khi mở
1. Bộ dữ liệu mẫu lớn (hàng chục nghìn giao dịch) và dữ liệu "bẩn".
2. Gián đoạn ngẫu nhiên (tắt app, mất mạng) ở từng lô → tiếp tục đúng, không trùng.
3. Hai máy cùng một người đồng bộ đồng thời.
4. Nâng cấp từ **mọi** phiên bản local đã phát hành (migration v1→hiện tại).
5. Thử lùi: người dùng bỏ đồng bộ, xuất dữ liệu từ server, khôi phục vào máy sạch.

## Truyền thông
Thông báo trước cho người dùng (trong app và cửa hàng): lợi ích, dữ liệu nào được gửi, quyền kiểm soát, cách từ chối. Cập nhật [privacy-policy](legal/privacy-policy.md), [data-policy.md](data-policy.md), [faq.md](faq.md), khai báo cửa hàng.

## Quay lui kế hoạch chuyển
Nếu phát hiện lỗi hàng loạt: tắt đồng bộ bằng cờ tính năng, người dùng tiếp tục local (dữ liệu local không bị đổi), sửa server/client rồi chạy lại (idempotent).
