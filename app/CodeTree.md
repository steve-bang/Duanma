# CodeTree

Mỗi file một dòng: mục đích, hàm/thành phần chính, phụ thuộc.

## app/config
- `config/src/index.ts`: cấu hình động và mặc định (`defaultConfig`, `resolveConfig`); không phụ thuộc.

## app/i18n
- `i18n/src/index.ts`: kho chuỗi tiếng Việt (`t`, `pendingKeys`); không phụ thuộc.

## app/domain/src
- `errors.ts`: `DomainError` và mã lỗi; không phụ thuộc.
- `money.ts`: `money`, `add`, `sub`, `assertAmount`, `convert` (bigint); phụ thuộc config, errors.
- `dates.ts`: ngày dạng chuỗi, `addMonthsAnchored`, `monthRange`; không phụ thuộc.
- `types.ts`: kiểu Account, Category, Txn (6 loại), Asset, Liability; phụ thuộc dates.
- `ledger.ts`: `accountBalance`, `allBalances`, `validateNewTxn`, `refundableRemaining`, `applyEdit`, `softDelete`, `buildTransferFee`; phụ thuộc money, types, errors.
- `fx.ts`: `findRate`, `isStale`, `sumInBase`; phụ thuộc money, dates.
- `reports.ts`: `summarize`, `expenseByCategory`, `flowByAccount`, `compareSummaries`; phụ thuộc fx, types.
- `budget.ts`: `budgetProgress`, `assertNoDuplicateTotal`, `categoryOverlaps`; phụ thuộc reports.
- `networth.ts`: `netWorth`, `validateAsset`, `applyPrincipalPayment`; phụ thuộc ledger, fx.
- `goals.ts`: `goalProgress`, `contribute`, `projectCompletion`, `reachedMilestones`; phụ thuộc dates.
- `recurring.ts`: `dueDates`, `processDue`, `confirmOccurrence`, `skipOccurrence`, `pauseRule`, `resumeRule`, `editRule`; phụ thuộc ledger, dates.
- `forecast.ts`: `forecastAccount`; phụ thuộc recurring, dates.
- `family.ts`: `can`, `canEditTxn`, `createInvite`, `acceptInvite`, `assertSingleOwner`; phụ thuộc config, errors.
- `liability.ts`: `estimateSchedule`, `payoffPlan`; phụ thuộc errors.
- `ids.ts`: `uuidv7`; không phụ thuộc.
- `index.ts`: cổng xuất.

## app/domain/test
- `fixtures.ts`: dữ liệu mẫu cho test; các file `*.test.ts`: 74 test cho các module trên.

## app/data/src
- `driver.ts`: giao diện `SqlDriver` đồng bộ (SQLite cục bộ, thay được bằng API); không phụ thuộc.
- `migrations.ts`: lược đồ SQL có phiên bản, `migrate`; phụ thuộc driver.
- `repos.ts`: `Repos` — mọi truy vấn ràng buộc user_id, khóa lạc quan, xóa mềm, nhật ký; phụ thuộc driver, domain.
- `services.ts`: `LedgerService` (tài khoản, giao dịch idempotent, sửa/xóa/khôi phục, điều chỉnh, trả nợ), `RecurringService` (chạy đến hạn, xác nhận, bỏ qua); phụ thuộc repos, domain, config.
- `auth.ts`: `AuthService` (đăng ký/đăng nhập/đổi mật khẩu/sinh trắc), `pbkdf2Hasher`; phụ thuộc driver, config, domain.
- `index.ts`: cổng xuất.

## app/data/test
- `helpers.ts`: bộ điều hợp `node:sqlite` cho test và hàm `setup`; `data.test.ts`: 17 test lớp dữ liệu.

## Cấu hình repo app
- `package.json`, `tsconfig*.json`, `vitest.config.ts`, `eslint.config.js`, `.prettierrc.json`: workspace, kiểm tra kiểu, test, lint, format. Chạy `npm run check`.
- `DEVIATIONS.md`: giả định và chỗ lệch cần duyệt; `CHANGELOG.md`: thay đổi người dùng thấy.

## mobile (Expo / expo-router)
- mobile/package.json, app.json, babel.config.js, metro.config.js, tsconfig.json — cấu hình Expo SDK 52; Metro ánh xạ @pfm/* về các gói nguồn; mobile không nằm trong workspaces.
- mobile/scripts/gen-tokens.mjs — sinh src/theme/tokens.generated.ts từ ds/tokens.json (không sửa tay file sinh).
- mobile/src/theme/index.tsx — useTheme: màu sáng/tối, khoảng cách, bo góc, kiểu chữ từ token; MIN_TOUCH = 44.
- mobile/src/logic/format.ts — formatMoney, parseAmountInput, formatDate, localToday (thuần).
- mobile/src/logic/txnForm.ts — validateTxnForm: kiểm tra biểu mẫu thêm giao dịch → đầu vào dịch vụ hoặc khóa lỗi i18n.
- mobile/src/logic/txnRow.ts — describeTxn: dòng hiển thị giao dịch (số tiền có dấu, loại màu, mô tả).
- mobile/src/logic/homeVm.ts — buildHome, buildCategoryBreakdown: số liệu Trang chủ/Báo cáo từ công thức domain.
- mobile/src/logic/screenState.ts — ScreenState (loading/empty/error/offline/forbidden/ready), stateFromError, readyOrEmpty.
- mobile/src/logic/authErrors.ts — ánh xạ lỗi domain → khóa chuỗi (đăng nhập, lưu giao dịch).
- mobile/src/runtime/db.ts — bộ điều hợp SqlDriver trên expo-sqlite + migrate.
- mobile/src/runtime/hasher.ts — PBKDF2-SHA256 cho React Native (@noble/hashes), tương thích pbkdf2Hasher.
- mobile/src/runtime/AppRuntime.tsx — AppRuntimeProvider, useRuntime (phiên, SecureStore, sinh trắc, dịch vụ), useData (nạp dữ liệu → ScreenState).
- mobile/src/components/ui.tsx — T, Screen, Card, Button, IconButton, Field, Choice, MoneyText, StateView.
- mobile/app/_layout.tsx — gốc + Gate điều hướng theo phiên; app/index.tsx — điểm vào.
- mobile/app/(auth)/ login, register, unlock — xác thực email/mật khẩu và mở khóa sinh trắc.
- mobile/app/(tabs)/ home, activity, add, reports, profile — 5 tab chính.
- mobile/app/accounts/ index, new — quản lý tài khoản (lưu trữ, không xóa cứng).
- mobile/test/ logic, flow, hasher — test logic thuần, luồng chính trên SQLite bộ nhớ, kiểm chéo hàm băm.
- mobile/src/logic/txnEdit.ts — isEditable, initialEditForm, buildEditPatch: biểu mẫu và bản vá Sửa giao dịch.
- mobile/src/logic/reportVm.ts — buildReport, shiftMonth, monthLabel: báo cáo tháng + so sánh tháng trước.
- mobile/app/txn/[id].tsx — màn Sửa giao dịch; mobile/test/edit-report.test.ts — test sửa giao dịch và báo cáo tháng.
- mobile/src/logic/rateInput.ts — parseRateInput, formatRate: đọc/hiển thị tỷ giá định dạng Việt.
- mobile/app/rates.tsx — màn Tỷ giá (nhập tay, hiển thị tỷ giá hiện tại).

