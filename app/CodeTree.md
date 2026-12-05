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
- mobile/src/logic/txnForm.ts — validateTxnForm: kiểm tra biểu mẫu thêm giao dịch → đầu vào dịch vụ hoặc khóa lỗi i18n; amountError, resolveNamedCategory, suggestDefaults, quickDateText, duplicateForm (D-62). logic/format.ts: parseAmountText (hậu tố k/tr, lỗi định dạng), amountToText.
- mobile/src/logic/txnRow.ts — describeTxn: dòng hiển thị giao dịch (số tiền có dấu, loại màu, mô tả).
- mobile/src/logic/homeVm.ts — buildHome, buildCategoryBreakdown, recentRows, homeBudget, relativeDateLabel: số liệu Trang chủ/Báo cáo từ công thức domain.
- mobile/src/logic/categoryStyle.ts — categoryLook: biểu tượng/màu của danh mục (kiểu đã lưu hoặc dự phòng ổn định).
- mobile/src/components/categoryIcon.tsx — CategoryTile: ô biểu tượng màu (khóa cấu hình → lucide).
- mobile/app/categories/edit.tsx — tạo/sửa danh mục (CAT-02).
- mobile/src/logic/activityVm.ts — lọc (từ khóa, loại, tài khoản, danh mục, khoảng ngày) và groupByDay: nhóm theo ngày, dòng hiển thị, tổng thu−chi của ngày.
- mobile/src/components/activityList.tsx, activityFilterSheet.tsx — ActivityGroups, TxnTile; sheet Bộ lọc. mobile/src/runtime/undoStore.ts, useTxnDelete.ts — ngăn xếp hoàn tác và xóa mềm có xác nhận dùng chung.
- mobile/src/logic/profileVm.ts — profileCard: chữ cái đầu, tên, email cho thẻ hồ sơ. mobile/src/components/settingsRows.tsx — SettingsGroup, SettingsRow.
- mobile/src/logic/wealthVm.ts — buildWealth, wealthBreakdown, historyRows; mobile/src/components/netWorthSheet.tsx — sheet "Cách tính"; mobile/app/wealth/history.tsx — Lịch sử tài sản ròng.
- mobile/src/logic/budgetVm.ts — budgetOverview, daysLeftInMonth, monthSpanLabel, levelBadgeText: dữ liệu màn Ngân sách (thẻ tổng, dòng danh mục, nhãn mức).
- mobile/src/components/budgetCards.tsx — MonthChip, MonthSheet, BudgetTotalCard, BudgetItemsCard.
- mobile/src/logic/accountsVm.ts — accountList, accountTxns: tổng số dư, dòng tài khoản, giao dịch của một tài khoản.
- mobile/src/components/accountIcon.tsx, recentRowsCard.tsx — AccountTile; RecentRowsCard (dùng chung Tổng quan/Chi tiết tài khoản).
- mobile/app/accounts/{index,[id],edit,new}.tsx — danh sách, chi tiết, sửa (+điều chỉnh số dư), tạo tài khoản.
- mobile/src/logic/authForm.ts — registerFormError, canSubmitRegister: kiểm biểu mẫu đăng ký (Điều khoản).
- mobile/src/components/termsText.tsx — TermsText: câu Điều khoản/Chính sách, liên kết theo `legal.*`.
- mobile/app/(auth)/welcome.tsx — màn Chào AUTH-01.
- mobile/src/logic/screenState.ts — ScreenState (loading/empty/error/offline/forbidden/ready), stateFromError, readyOrEmpty.
- mobile/src/logic/authErrors.ts — ánh xạ lỗi domain → khóa chuỗi (đăng nhập, lưu giao dịch).
- mobile/src/runtime/db.ts — bộ điều hợp SqlDriver trên expo-sqlite + migrate.
- mobile/src/runtime/hasher.ts — PBKDF2-SHA256 cho React Native (@noble/hashes), tương thích pbkdf2Hasher.
- mobile/src/runtime/AppRuntime.tsx — AppRuntimeProvider, useRuntime (phiên, SecureStore, sinh trắc, dịch vụ), useData (nạp dữ liệu → ScreenState).
- mobile/src/components/ui.tsx — T, Screen, Card, Button, IconButton, Field, Choice, MoneyText, StateView.
- mobile/app/_layout.tsx — gốc + Gate điều hướng theo phiên; app/index.tsx — điểm vào.
- mobile/app/(auth)/ login, register, unlock — xác thực email/mật khẩu và mở khóa sinh trắc.
- mobile/app/(tabs)/ home, activity, budgets, reports, profile — 5 tab; add ẩn, mở bằng nút nổi (Fab).
- mobile/app/reports/ categories, trend, cashflow, category/[id], export — màn Báo cáo con; logic/reportDrill.ts, reportExport.ts; runtime/reportFilterStore.ts, exportQuotaPref.ts; components/reportFilter.tsx, reportScreen.tsx
- mobile/app/(auth)/forgot.tsx, login.tsx — logic/resetFlow.ts, authErrors.ts; runtime/useCountdown.ts; logic/session.ts (khóa lại sau nền); (auth)/unlock.tsx (sinh trắc + mật khẩu dự phòng)
- mobile/app/accounts/ index, new — quản lý tài khoản (lưu trữ, không xóa cứng).
- mobile/test/ logic, flow, hasher — test logic thuần, luồng chính trên SQLite bộ nhớ, kiểm chéo hàm băm.
- mobile/src/logic/txnEdit.ts — isEditable, initialEditForm, buildEditPatch: biểu mẫu và bản vá Sửa giao dịch.
- mobile/src/logic/reportVm.ts — buildReport, shiftMonth, monthLabel: báo cáo tháng + so sánh tháng trước.
- mobile/app/txn/[id].tsx — màn Sửa giao dịch; mobile/test/edit-report.test.ts — test sửa giao dịch và báo cáo tháng.
- mobile/src/logic/rateInput.ts — parseRateInput, formatRate: đọc/hiển thị tỷ giá định dạng Việt.
- mobile/app/rates.tsx — màn Tỷ giá (nhập tay, hiển thị tỷ giá hiện tại).
- data/src/planning.ts — PlanService: saveBudget, deleteBudget, createGoal, contribute, setGoalStatus (kiểm tra luật trước khi ghi). data/test/planning.test.ts — test dịch vụ.
- mobile/src/logic/planVm.ts — buildBudgetRows, buildGoalRows: số liệu hiển thị Ngân sách/Mục tiêu. mobile/src/logic/planForm.ts — validateBudgetForm, validateGoalForm, validateContribution.
- mobile/app/budgets/ index, edit — Ngân sách; mobile/app/goals/ index, new — Mục tiêu; mobile/test/plan.test.ts — test logic.
- mobile/src/components/ui.tsx: thêm MultiChoice, ProgressBar.
- data/src/wealth.ts — WealthService: createAsset, revalue, editAsset, setAssetOwned, createLiability, editLiability, adjustOutstanding, setLiabilityArchived. data/test/wealth.test.ts — test tài sản, nợ, định kỳ (dịch vụ).
- data/src/services.ts: RecurringService thêm createRule, updateRule, setRuleStatus; repayDebt kiểm tra tiền tệ + ghi lịch sử. data/src/migrations.ts: v3.
- mobile/src/logic/wealthVm.ts — buildWealth, buildSchedule, valuationHistory, changeHistory. mobile/src/logic/wealthForm.ts — validateAssetForm/RevalueForm/LiabilityForm/RepayForm/AdjustForm, parsePercent.
- mobile/src/logic/recurringVm.ts — nextDue, buildRuleRows, buildPending, validateRuleForm. mobile/src/logic/labels.ts — codeLabel (nhãn cho mã loại từ cấu hình).
- mobile/app/wealth/ index, history, assets, liabilities (danh sách), asset-new, asset-edit, asset/[id], liability-new, liability-edit, liability/[id] — Tài sản ròng, tài sản, khoản nợ. mobile/src/components/wealthRows.tsx — WealthListRow/Card, InfoCard, Badge. mobile/test/wealth-lists.test.ts.
- mobile/app/family/ index, invite, invites, member, transfer, shared, privacy, activity, budget, budget-edit, goals, goal, goal-new, goal-edit, txn-new — Gia đình (D-84: migration 13 family_budget_categories). mobile/src/components/familyHome.tsx — chip chế độ + dashboard gia đình; mobile/src/runtime/viewModePref.ts; mobile/src/logic/familyForm.ts. mobile/src/components/familyUi.tsx — Avatar, RoleTag, ConfirmDialog. mobile/test/family-vm.test.ts.
- mobile/app/recurring/ index, edit — Giao dịch định kỳ. mobile/test/wealth-recurring.test.ts — test logic.

- data/src/family.ts — FamilyService: view, createGroup, invite, myInvites, acceptInvite, declineInvite, revokeInvite, changeRole, removeMember, leave, transferOwnership, disband, setAccountShared, visibleAccounts. data/test/family.test.ts, data/test/catalog.test.ts — test gia đình, danh mục, tài khoản. data/src/migrations.ts: v4.
- data/src/services.ts: LedgerService thêm editCategory, editAccount, kiểm tra tên danh mục trùng. data/src/repos.ts: updateCategory.
- domain/src/networthHistory.ts — netWorthHistory: Net Worth cuối tháng. domain/test/networthHistory.test.ts.
- mobile/src/logic/activityVm.ts — filterTxns, fold, isFiltering (tìm/lọc giao dịch). mobile/src/logic/txnForm.ts: thêm hoàn tiền (refundOfId), refundCandidates.
- mobile/src/logic/forecastVm.ts — buildForecast, defaultOptions. mobile/src/logic/premiumVm.ts — planColumns, planUsage. mobile/src/logic/familyVm.ts — familyActions, slotsLeft. mobile/src/logic/themePref.ts — parseThemePref, resolveScheme.
- mobile/src/theme/preference.ts — lưu/phát tùy chọn giao diện (SecureStore).
- mobile/app/categories/index.tsx, accounts/[id].tsx, forecast.tsx, premium.tsx, family/index.tsx, settings.tsx, password.tsx — các màn mới. mobile/app/(tabs)/activity.tsx có tìm/lọc; add.tsx có Hoàn tiền; wealth/index.tsx có lịch sử.
- mobile/test/ activity, forecast, premium, family, settings (.test.ts) — test logic thuần; flow.test.ts thêm đổi mật khẩu và hoàn tiền đầu-cuối.
- data/src/privacy.ts — exportUserData. data/src/auth.ts: deleteAccount (vô hiệu hóa, ẩn danh hóa). data/src/family.ts: sharedAccountViews. data/src/planning.ts: voidContribution. data/src/migrations.ts: v5. data/test/privacy.test.ts.
- mobile/src/runtime/privacyPref.ts — tùy chọn ẩn số dư. mobile/src/logic/exportFile.ts — exportFileName, exportText. mobile/app/delete-account.tsx; mobile/app/_layout.tsx có PrivacyMask; mobile/app/settings.tsx có Quyền riêng tư/Xuất dữ liệu/Xóa tài khoản. mobile/test/export.test.ts.
- data/src/wealth.ts: voidValuation, undoLiabilityAdjustment. data/src/repos.ts: voidAssetValuation, voidLiabilityChange, listAssetValuations/listLiabilityChanges(includeVoided). data/src/migrations.ts: v6.
- mobile/src/logic/chart.ts — barLayout (hình học cột, hỗ trợ âm). mobile/src/components/ui.tsx: BarChart. mobile/test/chart.test.ts.
- mobile/src/components/actionError.tsx — hook useActionError + ErrorNote (bắt lỗi thao tác, hiện thông báo)
- mobile/app/(auth)/forgot.tsx — quên/đặt lại mật khẩu (email → mã → mật khẩu mới)
- mobile/app/onboarding.tsx — Onboarding 6 bước; logic/onboardingVm.ts (bước, tiến độ), runtime/onboardingPref.ts (lưu tiến độ + refs chống trùng)
- mobile/src/theme/fonts.ts, fontState.ts — nạp và ánh xạ font Inter
- mobile/src/logic/periodReport.ts — báo cáo theo kỳ Tháng/Quý/Năm và theo tài khoản

- data/src/restore.ts — khôi phục sao lưu (parseBackup, restoreUserData); data/src/resetDelivery.ts — kênh gửi mã (createResetSender)
- mobile/app/restore.tsx — màn Khôi phục; logic/restoreVm.ts; logic/resetDelivery.ts (chọn kênh theo môi trường)
- README.md, docs/*.md, docs/legal/*.md — bộ tài liệu dự án (xem bảng ở README)
- mobile/app/recurring/calendar.tsx — lịch sắp đến hạn (D-85). mobile/src/components/{currencyPicker,lineChart,statusTag}.tsx — chọn tiền tệ có ô tìm, biểu đồ đường, nhãn trạng thái. mobile/src/logic/{currencyPick,recurringLabel}.ts; rateInput.rateStatus; chart.lineLayout; recurringVm.monthTotals/buildCalendar; forecastVm (history, thu/chi, chi tiết tuần).
- mobile/app/{forecast-warning,currency-total}.tsx, recurring/{[id],history,failed}.tsx — màn mới (D-86). mobile/src/components/{sheet,formRows,forecastBlocks,recurringConfirmSheet}.tsx — BottomSheet, SelectRow, khối Dự báo/Sắp đến hạn, xác nhận định kỳ. mobile/src/logic/{recurringForm,recurringHistory}.ts; recurringVm.upcomingRules; accountsVm.foreignInfo/currencyBreakdown.
- mobile/src/components/formRows.tsx có thêm TypeRow, DateRow (D-88).

## D-89 (thêm)
- `mobile/src/components/netWorthLine.tsx` (đường tài sản ròng), `actionMenu.tsx` (menu ⋮)
- `mobile/src/logic/goalVm.ts`, `liabilityPlan.ts`; `wealthVm.ts` (+`monthsSince`, `earliestDate`); `activityVm.ts` (+`monthOfFilter`, `withMonth`)
- `mobile/app/goals/[id].tsx`, `txn/detail.tsx`, `security.tsx`, `wealth/liability/schedule.tsx`, `wealth/liability/payoff.tsx`, `wealth/asset/history.tsx`
- `data/src/auth.ts` (+`passwordLastChanged`)

## D-91 (thêm)
- `domain/src/liability.ts` (+`splitDebtPayment`), `domain/src/recurring.ts` (+`RuleKind` 'debt', `liabilityId`)
- `data/src/services.ts` (`RecurringService.confirmDebt`, `LedgerService.repayDebt` nhận `link`), `repos.ts`, `restore.ts`, `migrations.ts` (v15)
- `mobile/src/logic/recurringVm.ts` (+`moneyKind`), `mobile/app/recurring/edit.tsx` (chế độ trả nợ), `wealth/liability/schedule.tsx` (nút nhắc)
- Test: `data/test/recurring-debt.test.ts`
