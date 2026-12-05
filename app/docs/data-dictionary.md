# Từ điển dữ liệu

SQLite cục bộ, phiên bản lược đồ hiện tại **v9** (`schema_version`). Cột chung (AUDIT): `version` (khóa lạc quan), `created_at`, `updated_at`, `deleted_at` (xóa mềm). Tiền: số nguyên đơn vị nhỏ nhất (cột `*_minor`). Ngày: `YYYY-MM-DD`; dấu thời gian: ISO UTC.

## Quy tắc chung
- Mọi bảng người dùng có `user_id`; truy vấn luôn lọc theo người dùng hiện tại.
- Không xóa cứng; liệt kê "đang dùng" = `deleted_at IS NULL` (và `voided_at IS NULL` ở các bảng lịch sử).
- Danh mục mặc định dùng chung có `user_id` NULL.

## Bảng
| Bảng | Từ | Nội dung chính |
|---|---|---|
| `users` | v1 | `email` (duy nhất), `password_hash` (PBKDF2). Tài khoản bị xóa = ẩn danh hóa email, xóa băm (D-40) |
| `accounts` | v1 | `name`, `kind`, `currency`, `opening_minor` (>= 0), `allow_negative`, `archived` |
| `categories` | v1 | `type` (chi/thu), `is_default`, `archived`; `user_id` NULL = mặc định |
| `transactions` | v1 | `type` (expense, income, transfer, adjustment, refund, debt_repayment), `account_id`, `to_account_id`, `category_id`, `amount_minor`, `to_amount_minor`, `delta_minor`, `refund_of_id`, `liability_id`, `txn_date`, `idempotency_key` (duy nhất theo người dùng), `recurring_rule_id`, `fee_of_id` (v9: khoản chi phụ — phí chuyển tiền hoặc tiền lãi trả nợ — trỏ tới giao dịch chính), `created_by/updated_by` |
| `audit_log` | v1 | Nhật ký thay đổi giao dịch: trước/sau dạng JSON |
| `fx_rates` | v1 | Tỷ giá `from`→`to` (chuỗi thập phân), `as_of`, `source` |
| `budgets` | v2 | `month`, `amount_minor` (> 0), `scope_json` (tổng hoặc theo danh mục) |
| `assets` | v2 | Tài sản: `value_minor`, `currency`, `owned` (false = đã bán) |
| `liabilities` | v2, v3, v14 | Khoản nợ: `outstanding_minor`, `annual_rate_pct`, `due_date`, `status`, `archived`, `early_fee_pct`, `payoff_extra_minor` |
| `goals` | v2 | `target_minor`, `current_minor`, `status`, `milestones_json` |
| `goal_contributions` | v2, v5 | Đóng góp; `voided_at` khi hủy |
| `recurring_rules` | v2, v15 | Quy tắc định kỳ (`frequency`, `interval_n`, `mode`, `status`, `processed_through`, `liability_id` cho loại `debt`) |
| `recurring_occurrences` | v2 | Lần đến hạn (khóa `rule_id`+`due_date`), `snapshot_json`, `txn_id` |
| `asset_valuations` | v3, v6 | Lịch sử định giá; `voided_at` |
| `liability_changes` | v3, v6 | Lịch sử dư nợ; `voided_at` |
| `family_groups`, `family_members`, `family_invites`, `family_shared_accounts` | v4 | Nhóm gia đình, vai trò (owner/member/viewer), lời mời, tài khoản chia sẻ chỉ đọc |
| `password_resets` | v7 | Mã đặt lại (băm), hạn, số lần sai, `used_at` |
| `login_attempts` | v8 | Số lần đăng nhập sai và `locked_until` theo email |
| `password_history` | v8 | Băm các mật khẩu cũ (chặn dùng lại) |

## Lưu ngoài SQLite (SecureStore)
`pfm.session.user`, `pfm.session.biometric`, tiến độ Onboarding theo người dùng, tùy chọn ẩn số dư, bộ đếm xuất báo cáo theo người dùng và tháng.

## Bản xuất / khôi phục (`schema` = 1)
Khóa: `accounts, categories, transactions, budgets, goals, goalContributions, assets, assetValuations, liabilities, liabilityChanges, recurringRules, recurringOccurrences, fxRates`. Không có thông tin đăng nhập. Bản xuất **không** chứa ngân sách/mục tiêu/quy tắc/danh mục đã xóa mềm. Khi đổi cấu trúc: tăng `EXPORT_SCHEMA_VERSION`, giữ khả năng đọc bản cũ.

## Thêm migration mới
Xem [conventions.md](conventions.md#thêm-migration): thêm cuối danh sách, không sửa migration cũ, cập nhật test đếm phiên bản và bảng trên.
