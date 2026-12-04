# Kiến trúc

## Nguyên tắc
Logic nghiệp vụ độc lập hạ tầng: cùng một `domain` chạy được với SQLite cục bộ hôm nay và API/PostgreSQL sau này (D-01). Mọi phụ thuộc đi một chiều từ trên xuống.

## Các tầng
```
mobile/app (màn hình, expo-router)
   │ dùng
mobile/src/logic  (view-model thuần: nhận dữ liệu → trả số liệu hiển thị; có test)
mobile/src/runtime (AppRuntime: phiên, dịch vụ, nạp dữ liệu; SecureStore; expo-sqlite)
   │ gọi
data/src (SqlDriver → Repos → Services: Ledger, Recurring, Plan, Wealth, Family, Auth, Restore, ResetDelivery)
   │ gọi
domain/src (hàm thuần: money, ledger, reports, budget, goals, recurring, forecast, networth, liability, family, fx)
config (cấu hình động)      i18n (chuỗi tiếng Việt)
```

| Gói | Vai trò | Quy tắc |
|---|---|---|
| `domain` | Quy tắc nghiệp vụ dạng hàm thuần, kiểu dữ liệu, lỗi | Không I/O, không phụ thuộc gói khác ngoài `config` |
| `config` | `defaultConfig`, `resolveConfig` | Mọi ngưỡng/giới hạn đổi được nằm ở đây |
| `data` | `SqlDriver` (giao diện), migration, `Repos`, các Service | Mọi truy vấn ràng buộc `user_id`; ghi qua giao dịch DB |
| `i18n` | Chuỗi hiển thị (`t`, `tf`, cờ `pending`) | Không chuỗi cứng trong màn hình |
| `mobile` | Giao diện Expo | Màn hình mỏng; tính toán nằm ở `logic/*` |

## Luồng điển hình: thêm giao dịch
Màn Thêm → `logic/txnForm.validateTxnForm` (kiểm tra biểu mẫu) → `LedgerService.createTxn` (idempotent theo khóa) → `Repos.insertTxn` trong một giao dịch DB → `bump()` tăng `version` → các màn dùng `useData` nạp lại → `logic/homeVm`/`reportVm` tính số liệu bằng hàm `domain`.

## Tiền và thời gian
- Tiền là **số nguyên theo đơn vị nhỏ nhất** (VND: đồng). Quy đổi tỷ giá dùng bigint. Không dùng số thực cho tiền.
- Ngày là chuỗi `YYYY-MM-DD` theo giờ máy người dùng (không UTC); dấu thời gian ISO UTC cho `created_at`/`updated_at`.

## Lưu trữ phía thiết bị
- SQLite (`expo-sqlite`): dữ liệu nghiệp vụ, phiên bản lược đồ ở bảng `schema_version`.
- `expo-secure-store`: phiên (`pfm.session.user`), bật sinh trắc, ẩn số dư, tiến độ Onboarding, hạn mức xuất theo tháng.
- Tệp sao lưu JSON: do người dùng giữ (xuất/khôi phục).

## Điểm mở rộng đã chừa sẵn
- Thay `SqlDriver` bằng API/PostgreSQL mà không đổi `domain` hay service.
- Thay `createResetSender` bằng cổng gọi server khi có backend sở hữu bước xác minh.
- Cấu hình ghi đè qua `resolveConfig` (sau này nạp remote config).

## Sơ đồ module chi tiết
Xem [CodeTree.md](../CodeTree.md).
