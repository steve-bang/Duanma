# Ma trận truy vết

Yêu cầu (mã BR trong tài liệu BA) → màn hình → mã nguồn → test. Mức **nhóm chức năng**; chi tiết từng BR theo từng màn nằm ở `../../br/brmap.py` (ánh xạ Screen ID → BR) và các chú thích "Quy tắc liên quan" ở đầu mỗi file. Cột trạng thái dựa trên DEVIATIONS và CHANGELOG; cập nhật khi thay đổi.

| Nhóm (BR) | Màn hình (`mobile/app`) | Domain / Data | View-model | Test chính | Trạng thái |
|---|---|---|---|---|---|
| Xác thực (AUTH, SET) | `(auth)/login, register, forgot, unlock`, `password`, `settings`, `delete-account` | `data/auth.ts`, `privacy.ts` | `authErrors`, `resetFlow`, `resetDelivery` | `data/test/data.test.ts`, `privacy.test.ts`; `mobile/test/reset-flow, reset-delivery, hasher, settings` | Xong (OTP thật chờ dịch vụ, D-59) |
| Onboarding (ONB) | `onboarding` | `services.seedDefaultCategories` | `onboardingVm` | `mobile/test/onboarding.test.ts` | Xong (D-49, D-53, D-54) |
| Tổng quan (DASH/HOME) | `(tabs)/home` | `domain/reports`, `networth` | `homeVm`, `screenState` | `mobile/test/logic, flow` | Xong |
| Giao dịch (TXN, ACT) | `(tabs)/add, activity`, `txn/[id]` | `domain/ledger`; `data/services (LedgerService)` | `txnForm`, `txnRow`, `txnEdit`, `activityVm` | `domain/test/ledger, misc`; `data/test/data.test.ts`; `mobile/test/activity, edit-report, flow` | Xong (D-02, D-09, D-16) |
| Tài khoản (ACC) | `accounts/*` | `ledger`, `services` | `homeVm` | `data/test/data.test.ts` | Xong |
| Danh mục (CAT) | `categories` | `services` | `labels` | `data/test/data.test.ts`, `mobile/test/onboarding` | Xong (D-53) |
| Ngân sách (BUD) | `(tabs)/budgets`, `budgets/edit` | `domain/budget`; `data/planning (PlanService)` | `planVm`, `planForm` | `mobile/test/plan.test.ts` | Xong |
| Mục tiêu (GOAL) | `goals/*` | `domain/goals`; `PlanService` | `planVm` | `domain/test/goals`; `mobile/test/plan` | Xong (D-42) |
| Tài sản, nợ, tài sản ròng (AST, LIA, NW) | `wealth/*` | `domain/networth, liability`; `data/wealth` | `wealthVm`, `wealthForm`, `chart` | `domain/test/networth, networthHistory`; `mobile/test/wealth-recurring, chart` | Xong (D-04, D-43, D-46) |
| Định kỳ (REC) | `recurring/*` | `domain/recurring`; `RecurringService` | `recurringVm` | `domain/test/recurring`; `mobile/test/wealth-recurring` | Xong (D-06) |
| Dự báo (FCS) | `forecast` | `domain/forecast` | `forecastVm` | `domain/test/forecast`; `mobile/test/forecast` | Xong (D-05) |
| Tiền tệ, tỷ giá (CUR) | `rates` | `domain/fx, money` | `rateInput` | `domain/test/money`; `mobile/test/edit-report` | Xong |
| Gia đình (FAM) | `family` | `domain/family`; `data/family` | `familyVm` | `mobile/test/family.test.ts` | Xong, chỉ đọc (D-41) |
| Báo cáo (REP) | `(tabs)/reports`, `reports/*` | `domain/reports` | `reportVm`, `periodReport`, `reportDrill`, `reportExport` | `domain/test/reports`; `mobile/test/period-report, report-drill, report-export, export` | Xong (D-56) |
| Gói Premium (SUB) | `premium` | `config.plans` | `premiumVm` | `mobile/test/premium.test.ts` | **Mô phỏng** (`premiumMock`), chưa thanh toán thật |
| Dữ liệu: xuất, khôi phục, xóa (SET/GBR) | `settings`, `restore`, `delete-account` | `data/privacy, restore` | `exportFile`, `restoreVm` | `data/test/privacy.test.ts, restore.test.ts`; `mobile/test/restore-vm` | Xong (D-39, D-40, D-60) |
| Khả năng chịu lỗi (RES) | — | `useActionError`, idempotency | `screenState` | `mobile/test/flow` | **Một phần**: online-first; RES-02/05/06 ngoài phạm vi MVP, chờ BA |

## Cách dùng
1. Thêm yêu cầu mới: thêm dòng, ghi mã BR, màn, module, test; nếu lệch BA thì thêm `D-xx`.
2. Trước phát hành: mọi dòng "Xong" phải có test tương ứng; dòng "Mô phỏng/Một phần" phải có trong [roadmap.md](roadmap.md).
3. Muốn truy vết sâu theo BR từng màn: tra `../../br/brmap.py` bằng Screen ID, rồi tìm mã BR trong chú thích đầu file mã nguồn (`grep -rn "TXN-BR-017" app/`).
