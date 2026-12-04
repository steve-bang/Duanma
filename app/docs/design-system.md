# Hệ thống thiết kế

Nguồn sự thật: `ds/tokens.json` (design token) → sinh `mobile/src/theme/tokens.generated.ts` bằng `node mobile/scripts/gen-tokens.mjs`. **Không sửa tay file sinh.** Màn hình thiết kế nằm ở `merged/` (canvas); đây là tài liệu cho phần mã.

## Token
| Nhóm | Ví dụ | Dùng qua |
|---|---|---|
| Màu (sáng/tối) | `canvas`, `surface`, `ink`, `ink-secondary`, `primary`, `income`, `expense`, `transfer`, `warning`, `error`, `success`, `focus-ring`… (30 token) | `useTheme().c.<tên camelCase>` |
| Chữ | `body`, `secondary`, `caption`, `label`, `amount`, `button`, tiêu đề… + 4 font Inter 400/500/600/700 | `<T v="...">` (chọn font đúng độ đậm, `withInter`) |
| Khoảng cách | thang `s*` | `useTheme().s` |
| Bo góc | `radius-xs/sm/md…` | `useTheme().r` |
| Bóng | `shadow` | token trong theme |

Quy tắc: màn hình **không** ghi hex màu, cỡ chữ hay khoảng cách tùy ý; thêm giá trị mới = thêm token vào `ds/tokens.json` rồi sinh lại.

## Thành phần dùng chung (`mobile/src/components/ui.tsx`)
| Thành phần | Khi dùng |
|---|---|
| `Screen` | Khung mọi màn: vùng an toàn, cuộn, đệm; prop `fab` cho nút nổi |
| `T` | Mọi chữ; `v` = kiểu chữ, `color` = token màu |
| `Card` | Nhóm thông tin; `accessibilityRole="alert"` cho khung thông báo |
| `Button` | Hành động chính/phụ/nguy hiểm (`kind`: primary, secondary, danger); `loading`, `disabled` |
| `IconButton`, `Fab` | Chỉ có icon → **bắt buộc** nhãn truy cập; Fab cho hành động chính của màn (thêm giao dịch) |
| `Field` | Ô nhập có nhãn, lỗi, gợi ý |
| `Choice`, `MultiChoice`, `OptionCards` | Chọn một / nhiều / thẻ lựa chọn |
| `MoneyText` | Số tiền kèm dấu và màu theo loại; tôn trọng ẩn số dư |
| `StateView` | Trạng thái màn: đang tải, trống, lỗi, ngoại tuyến, không có quyền |
| `ProgressBar`, `SegmentBar` | Tiến độ (ngân sách/mục tiêu); bước Onboarding |
| `BarChart`, `GroupedBarChart`, `TableRow` | Biểu đồ cột tự vẽ; bảng thay thế biểu đồ |
| `ErrorNote` + `useActionError` (`actionError.tsx`) | Lỗi nghiệp vụ khi ghi dữ liệu |
| `ReportFilterBar`, `FilterSheet`, `ReportScreen` | Bộ lọc kỳ/tài khoản và khung màn báo cáo |

## Quy ước
1. Dùng thành phần có sẵn trước khi tạo mới; cần biến thể → thêm prop, không sao chép.
2. Thành phần mới phải: dùng token, vùng chạm ≥ 44pt, có vai trò và nhãn, hỗ trợ sáng/tối ([accessibility.md](accessibility.md)).
3. Biểu tượng: `lucide-react-native` (một bộ duy nhất).
4. Chuỗi qua i18n; không chữ cứng trong thành phần.
5. Logic hiển thị phức tạp đặt ở `mobile/src/logic/*` (thuần, có test), không trong thành phần.

## Thêm token hoặc thành phần
1. Sửa `ds/tokens.json` (giữ cả sáng/tối), chạy gen-tokens, kiểm tra `tsc`.
2. Thêm thành phần vào `ui.tsx` (hoặc file riêng nếu chuyên biệt), thêm vào bảng trên.
3. Cập nhật canvas thiết kế nếu là thay đổi giao diện; ghi `DEVIATIONS` nếu lệch design.
