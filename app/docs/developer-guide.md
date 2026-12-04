# Hướng dẫn cho lập trình viên

Dành cho người mới vào dự án. Đọc theo thứ tự: [README](../README.md) → [architecture.md](architecture.md) → [conventions.md](conventions.md) → tài liệu này.

## 1. Chạy được trong 10 phút
```bash
git clone https://github.com/steve-bang/Duanma.git && cd Duanma/app
npm install                        # domain, config, data, i18n
(cd mobile && npm install)         # mobile có node_modules riêng
npm run check                      # phải xanh trước khi bắt đầu
cd mobile && npx expo start        # quét QR bằng Expo Go, hoặc nhấn i / a
```
Yêu cầu Node 22+ (test dùng `node:sqlite`). Sau khi đổi `ds/tokens.json`: `node mobile/scripts/gen-tokens.mjs`.

## 2. Bản đồ thư mục
| Thư mục | Chứa gì | Chạy ở đâu |
|---|---|---|
| `domain/` | Quy tắc nghiệp vụ, hàm thuần | Node + app |
| `config/` | `defaultConfig`, `resolveConfig` | Node + app |
| `data/` | Migration, `Repos`, Service, xác thực, xuất/khôi phục | Node (test) + app |
| `i18n/` | Chuỗi tiếng Việt | Node + app |
| `mobile/app/` | Màn hình (expo-router: tệp = đường dẫn) | App |
| `mobile/src/logic/` | View-model thuần có test | Node + app |
| `mobile/src/runtime/` | Phiên, dịch vụ, SecureStore, SQLite | App |
| `mobile/src/components/` | Thành phần giao diện | App |
| `mobile/test/`, `*/test/` | Test Vitest | Node |

Alias: `@/…` → `mobile/src/…`; `@pfm/domain|config|data|i18n` → gói nguồn (khai ở `tsconfig`, `metro.config.js` và `vitest.config.ts` — đổi alias phải sửa **cả ba**).

## 3. Vòng lặp làm việc hằng ngày
1. Chạy `npx vitest --watch` (hoặc `npx vitest run <đường dẫn test>`) ở thư mục `app`.
2. Viết/đổi **hàm thuần + test trước**, rồi nối vào màn hình.
3. `npm run check` trước mỗi commit; sửa định dạng bằng `npm run format:write`.
4. Cập nhật `CHANGELOG.md`, `CodeTree.md`, `DEVIATIONS.md` khi cần ([CONTRIBUTING](../../.github/CONTRIBUTING.md)).

## 4. Công thức thêm tính năng (từ dưới lên)
Ví dụ: thêm một loại báo cáo.
1. **Domain:** viết hàm thuần trong `domain/src/*.ts`, export ở `index.ts`, test ở `domain/test`. Không I/O, tiền là số nguyên.
2. **Config:** ngưỡng/giới hạn mới → `AppConfig` + `defaultConfig` (+ `resolveConfig` nếu đối tượng lồng) → ghi [configuration.md](configuration.md).
3. **Data (nếu cần lưu):** migration mới ở cuối `MIGRATIONS` (chỉ cộng thêm), hàm trong `Repos`, service; cập nhật test đếm phiên bản và [data-dictionary.md](data-dictionary.md). Ghi nhiều bảng trong `repos.atomic`.
4. **View-model:** `mobile/src/logic/<tên>.ts` nhận dữ liệu → trả số liệu hiển thị; có test ở `mobile/test`.
5. **i18n:** thêm khóa vào `i18n/src/index.ts` với `pending: true`; dùng `t('khóa')` / `tf('khóa', { tên })`. `MessageKey` tự suy ra từ khóa nên gõ sai là lỗi biên dịch.
6. **Màn hình:** thêm tệp vào `mobile/app/...` (đường dẫn = tệp); dùng `Screen`, `Card`, `Button`…; lấy dữ liệu bằng `useData`; ghi dữ liệu bọc `useActionError`; gọi `bump()` (hoặc service đã tự bump) để các màn nạp lại.
7. **Tài liệu/test tay:** [traceability.md](traceability.md), [device-test-checklist.md](device-test-checklist.md) nếu chạm giao diện/thiết bị.

## 5. Các mẫu hay dùng
**Ghi dữ liệu từ màn hình**
```tsx
const { run, error } = useActionError();   // xem components/actionError.tsx
<Button label={t('...')} onPress={() => run(() => ledger!.createTxn(input))} />
<ErrorNote error={error} />
```
**Nạp dữ liệu có trạng thái**
`useData` trả `ScreenState` (đang tải/trống/lỗi/ngoại tuyến/không quyền/sẵn sàng); hiển thị bằng `StateView`.

**Trạng thái dùng chung ngoài React:** store nhỏ bằng `useSyncExternalStore` (mẫu: `reportFilterStore.ts`, `privacyPref.ts`); lưu bền bằng SecureStore.

**Thêm cờ/ghi đè cấu hình:** `resolveConfig({ ... })` ở `AppRuntime`; biến `EXPO_PUBLIC_*` đọc đúng dạng `process.env.EXPO_PUBLIC_TÊN` (Expo nhúng lúc build, không đọc động).

## 6. Test: viết ở đâu, chạy thế nào
Xem [testing-strategy.md](testing-strategy.md). Tóm tắt: dùng `setup()` trong `data/test/helpers.ts` (SQLite bộ nhớ + dịch vụ), `clock()` giả cho thời gian, đối tượng giả cho `fetch`. Test mobile import `../src/...` (không dùng `@/` trong test vì Vitest chưa khai alias này).

## 7. Gỡ lỗi
| Triệu chứng | Nguyên nhân thường gặp |
|---|---|
| Metro báo không tìm thấy `@pfm/...` | Thiếu alias trong `metro.config.js`; xóa cache `npx expo start -c` |
| Hai bản React / hook lỗi "Invalid hook call" | Gói nguồn nạp React từ thư mục cha — giữ `nodeModulesPaths` trong `metro.config.js` |
| `tsc` ở mobile lỗi kiểu mà `tsc -b` ở gốc không lỗi | Hai cấu hình riêng; chạy `npm run typecheck` ở gốc (chạy cả hai) |
| Test mobile báo "Failed to load url @/..." | Test dùng `@/`; đổi sang đường dẫn tương đối |
| Số liệu lệch 1 đơn vị | Có chỗ dùng số thực hoặc làm tròn; tiền phải là số nguyên (`domain/money`) |
| Màn không cập nhật sau khi ghi | Thiếu `bump()`; kiểm tra service đã tăng `version` |
| Migration thất bại ở máy đã có dữ liệu | Migration không chạy được trên dữ liệu thật; test bằng cách nâng từ bản trước; **không sửa migration cũ** |
| Prettier báo lỗi file `.md`/`.json` | `npm run format:write` |
| Chuỗi hiện nguyên khóa (ví dụ `restore.title`) | Khóa thiếu trong `i18n/src/index.ts` |

Xem dữ liệu SQLite trên máy dev: dùng `expo-sqlite` qua màn hình tạm hoặc chạy test với `memoryDriver` và in kết quả `db.all(...)`. Không đưa mã gỡ lỗi in dữ liệu tài chính vào commit.

## 8. Lỗi người mới hay mắc
- Hard-code số/chuỗi thay vì dùng config/i18n.
- Dùng `number` thực cho tiền hoặc quên `Math.trunc` khi quy đổi — dùng hàm trong `domain/money`.
- Xóa cứng (`DELETE`) thay vì đặt `deleted_at`/`voided_at`.
- Truy vấn không lọc `user_id` (luôn đi qua `Repos`).
- Ghi nhiều bảng mà không bọc `repos.atomic`.
- Đặt logic tính toán trong thành phần React thay vì `logic/*`.
- Sửa migration đã phát hành.
- Quên `pending: true` cho chuỗi mới.
- Commit tệp bí mật hoặc đặt bí mật vào `EXPO_PUBLIC_*` (biến này **công khai** trong gói app).

## 9. Hỏi ai / đọc gì
Quyết định đã chốt: [adr.md](adr.md). Giả định lệch BA: [DEVIATIONS.md](../DEVIATIONS.md). Thuật ngữ: [glossary.md](glossary.md). Danh sách file: [CodeTree.md](../CodeTree.md).
