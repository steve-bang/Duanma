/**
 * Mục đích: lược đồ SQL có phiên bản (migration) cho dữ liệu cục bộ; cột phản ánh ERD để chuyển lên PostgreSQL.
 * Quy tắc liên quan: DM (UUID v7, version, created_at/updated_at/deleted_at), GBR-004 (số nguyên), TXN-BR-022.
 * Phụ thuộc: ./driver.
 */
import type { SqlDriver } from './driver';

const AUDIT = `version INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT`;

export const MIGRATIONS: { version: number; sql: string }[] = [
  {
    version: 1,
    sql: `
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, ${AUDIT});
CREATE TABLE accounts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL, kind TEXT NOT NULL,
  currency TEXT NOT NULL, opening_minor INTEGER NOT NULL CHECK (opening_minor >= 0), allow_negative INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0, ${AUDIT});
CREATE INDEX ix_accounts_user ON accounts(user_id);
CREATE TABLE categories (id TEXT PRIMARY KEY, user_id TEXT, name TEXT NOT NULL, type TEXT NOT NULL, is_default INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0, ${AUDIT});
CREATE INDEX ix_categories_user ON categories(user_id);
CREATE TABLE transactions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), type TEXT NOT NULL,
  account_id TEXT, to_account_id TEXT, category_id TEXT, amount_minor INTEGER, to_amount_minor INTEGER, delta_minor INTEGER,
  reason TEXT, liability_id TEXT, refund_of_id TEXT, txn_date TEXT NOT NULL, description TEXT, idempotency_key TEXT,
  recurring_rule_id TEXT, created_by TEXT, updated_by TEXT, ${AUDIT});
CREATE INDEX ix_txn_user_date ON transactions(user_id, txn_date);
CREATE INDEX ix_txn_account ON transactions(user_id, account_id);
CREATE UNIQUE INDEX ux_txn_idem ON transactions(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE TABLE audit_log (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, entity TEXT NOT NULL, entity_id TEXT NOT NULL, action TEXT NOT NULL,
  before_json TEXT, after_json TEXT, at TEXT NOT NULL);
CREATE TABLE fx_rates (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, from_currency TEXT NOT NULL, to_currency TEXT NOT NULL,
  rate TEXT NOT NULL, as_of TEXT NOT NULL, source TEXT NOT NULL);
CREATE INDEX ix_fx_user ON fx_rates(user_id, from_currency, to_currency, as_of);
`,
  },
  {
    version: 2,
    sql: `
CREATE TABLE budgets (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, month TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  scope_json TEXT NOT NULL, ${AUDIT});
CREATE TABLE assets (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL, value_minor INTEGER NOT NULL CHECK (value_minor >= 0),
  currency TEXT NOT NULL, acquired_on TEXT, owned INTEGER NOT NULL DEFAULT 1, ${AUDIT});
CREATE TABLE liabilities (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, type TEXT NOT NULL,
  outstanding_minor INTEGER NOT NULL CHECK (outstanding_minor >= 0), currency TEXT NOT NULL, annual_rate_pct REAL, due_date TEXT,
  status TEXT NOT NULL, ${AUDIT});
CREATE TABLE goals (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, target_minor INTEGER NOT NULL CHECK (target_minor > 0),
  current_minor INTEGER NOT NULL CHECK (current_minor >= 0), target_date TEXT, status TEXT NOT NULL, milestones_json TEXT NOT NULL, ${AUDIT});
CREATE TABLE goal_contributions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, goal_id TEXT NOT NULL REFERENCES goals(id),
  contrib_date TEXT NOT NULL, amount_minor INTEGER NOT NULL CHECK (amount_minor > 0), created_at TEXT NOT NULL);
CREATE TABLE recurring_rules (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0), category_id TEXT NOT NULL, account_id TEXT NOT NULL, frequency TEXT NOT NULL,
  interval_n INTEGER NOT NULL CHECK (interval_n >= 1), start_date TEXT NOT NULL, end_date TEXT, mode TEXT NOT NULL, status TEXT NOT NULL,
  processed_through TEXT, ${AUDIT});
CREATE TABLE recurring_occurrences (rule_id TEXT NOT NULL, user_id TEXT NOT NULL, due_date TEXT NOT NULL, status TEXT NOT NULL,
  snapshot_json TEXT NOT NULL, failure TEXT, txn_id TEXT, PRIMARY KEY (rule_id, due_date));
`,
  },
  {
    version: 3,
    sql: `
CREATE TABLE asset_valuations (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, asset_id TEXT NOT NULL REFERENCES assets(id),
  as_of TEXT NOT NULL, value_minor INTEGER NOT NULL CHECK (value_minor >= 0), note TEXT, kind TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE INDEX ix_asset_val ON asset_valuations(user_id, asset_id, as_of);
CREATE TABLE liability_changes (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, liability_id TEXT NOT NULL REFERENCES liabilities(id),
  as_of TEXT NOT NULL, outstanding_minor INTEGER NOT NULL CHECK (outstanding_minor >= 0), kind TEXT NOT NULL, reason TEXT, created_at TEXT NOT NULL);
CREATE INDEX ix_liab_chg ON liability_changes(user_id, liability_id, as_of);
ALTER TABLE liabilities ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
`,
  },
  {
    version: 4,
    sql: `
CREATE TABLE family_groups (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, name TEXT NOT NULL, ${AUDIT});
CREATE TABLE family_members (id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES family_groups(id), user_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner','member','viewer')), joined_at TEXT NOT NULL, removed_at TEXT);
CREATE UNIQUE INDEX ux_family_member_active ON family_members(group_id, user_id) WHERE removed_at IS NULL;
CREATE INDEX ix_family_member_user ON family_members(user_id);
CREATE TABLE family_invites (id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES family_groups(id), email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('member','viewer')), status TEXT NOT NULL, invited_by TEXT NOT NULL, created_at TEXT NOT NULL, expires_at TEXT NOT NULL);
CREATE INDEX ix_family_invite_email ON family_invites(email, status);
CREATE TABLE family_shared_accounts (id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES family_groups(id), account_id TEXT NOT NULL REFERENCES accounts(id),
  owner_id TEXT NOT NULL, shared_at TEXT NOT NULL, unshared_at TEXT);
CREATE UNIQUE INDEX ux_family_shared_active ON family_shared_accounts(group_id, account_id) WHERE unshared_at IS NULL;
`,
  },
  {
    version: 5,
    sql: `
ALTER TABLE goal_contributions ADD COLUMN voided_at TEXT;
`,
  },
  {
    version: 6,
    sql: `
ALTER TABLE asset_valuations ADD COLUMN voided_at TEXT;
ALTER TABLE liability_changes ADD COLUMN voided_at TEXT;
`,
  },
  {
    version: 7,
    sql: `
CREATE TABLE password_resets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  code_hash TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  used_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_password_resets_user ON password_resets(user_id, created_at);
`,
  },
  {
    version: 8,
    sql: `
CREATE TABLE login_attempts (
  email TEXT PRIMARY KEY,
  failed INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  updated_at TEXT NOT NULL
);
CREATE TABLE password_history (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_password_history_user ON password_history(user_id, created_at);
`,
  },
  {
    // Phí chuyển tiền gắn với giao dịch chuyển (xóa/khôi phục/đổi ngày đi cùng). Chỉ thêm cột, dữ liệu cũ không đổi.
    version: 9,
    sql: `
ALTER TABLE transactions ADD COLUMN fee_of_id TEXT;
CREATE INDEX ix_txn_fee_of ON transactions(user_id, fee_of_id) WHERE fee_of_id IS NOT NULL;
`,
  },
  {
    // Hồ sơ đăng ký: tên hiển thị (tùy chọn) và bằng chứng đồng ý Điều khoản (thời điểm + phiên bản). Chỉ thêm cột, dữ liệu cũ không đổi.
    version: 10,
    sql: `
ALTER TABLE users ADD COLUMN display_name TEXT;
ALTER TABLE users ADD COLUMN terms_accepted_at TEXT;
ALTER TABLE users ADD COLUMN terms_version TEXT;
`,
  },
  {
    // Danh mục: biểu tượng và màu (CAT-02). Chỉ thêm cột tùy chọn; danh mục cũ để trống và giao diện dùng kiểu mặc định.
    version: 11,
    sql: `
ALTER TABLE categories ADD COLUMN icon TEXT;
ALTER TABLE categories ADD COLUMN color TEXT;
`,
  },
  {
    // Gia đình (c20/c22): quyền xem tài khoản chung theo từng thành viên, lý do rời nhóm + đã xem thông báo, mã lời mời,
    // ngân sách chung, mục tiêu chung và các lần đóng góp (không xóa cứng: voided_at).
    version: 12,
    sql: `
ALTER TABLE family_members ADD COLUMN can_view_shared INTEGER NOT NULL DEFAULT 1;
ALTER TABLE family_members ADD COLUMN removed_reason TEXT;
ALTER TABLE family_members ADD COLUMN notice_seen_at TEXT;
ALTER TABLE family_invites ADD COLUMN code TEXT;
CREATE TABLE family_budgets (id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES family_groups(id),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0), currency TEXT NOT NULL, ${AUDIT});
CREATE UNIQUE INDEX ux_family_budget_group ON family_budgets(group_id) WHERE deleted_at IS NULL;
CREATE TABLE family_goals (id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES family_groups(id), name TEXT NOT NULL,
  target_minor INTEGER NOT NULL CHECK (target_minor > 0), currency TEXT NOT NULL, ${AUDIT});
CREATE INDEX ix_family_goal_group ON family_goals(group_id);
CREATE TABLE family_contributions (id TEXT PRIMARY KEY, goal_id TEXT NOT NULL REFERENCES family_goals(id), user_id TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0), contributed_on TEXT NOT NULL, created_at TEXT NOT NULL, voided_at TEXT);
CREATE INDEX ix_family_contrib_goal ON family_contributions(goal_id);
`,
  },
  {
    // Ngân sách chung theo danh mục (tên danh mục, vì danh mục thuộc từng chủ tài khoản). Xóa mềm khi đặt lại.
    version: 13,
    sql: `
CREATE TABLE family_budget_categories (id TEXT PRIMARY KEY, group_id TEXT NOT NULL REFERENCES family_groups(id), name TEXT NOT NULL,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0), ${AUDIT});
CREATE UNIQUE INDEX ux_family_budget_cat ON family_budget_categories(group_id, name) WHERE deleted_at IS NULL;
`,
  },
  {
    // Khoản nợ: phí tất toán sớm (%) và kế hoạch trả thêm mỗi tháng — cả hai tùy chọn.
    version: 14,
    sql: `
ALTER TABLE liabilities ADD COLUMN early_fee_pct REAL;
ALTER TABLE liabilities ADD COLUMN payoff_extra_minor INTEGER;
`,
  },
  {
    // Quy tắc định kỳ loại "trả nợ" (LIA-13): gắn với khoản nợ.
    version: 15,
    sql: `
ALTER TABLE recurring_rules ADD COLUMN liability_id TEXT;
`,
  },
];

/** Áp dụng các migration còn thiếu theo thứ tự; an toàn khi chạy lại. */
export function migrate(db: SqlDriver): number {
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  const cur =
    db.all<{ v: number | null }>('SELECT MAX(version) AS v FROM schema_version')[0]?.v ?? 0;
  for (const m of MIGRATIONS) {
    if (m.version <= cur) continue;
    db.transaction(() => {
      db.exec(m.sql);
      db.run('INSERT INTO schema_version (version) VALUES (?)', [m.version]);
    });
  }
  return MIGRATIONS[MIGRATIONS.length - 1]?.version ?? 0;
}
