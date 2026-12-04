/**
 * Mục đích: dựng dữ liệu hiển thị Giao dịch định kỳ (quy tắc, lần tới, lần chờ xác nhận) và kiểm tra biểu mẫu.
 * Quy tắc liên quan: REC-BR-001..010 (neo ngày, snapshot, xác nhận/bỏ qua, lỗi giữ chờ xử lý), GEC-009.
 * Phụ thuộc: @pfm/domain, @pfm/config, ./format.
 */
import type { AppConfig } from '@pfm/config';
import { dueDateAt, type Account, type Category, type Frequency, type Occurrence, type RecurringRule } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountText, parseDateInput } from './format';
import { amountError } from './txnForm';

export interface RuleRow {
  rule: RecurringRule;
  /** Ngày đến hạn kế tiếp sau `today` (chỉ khi đang chạy và chưa quá ngày kết thúc). */
  nextDue?: string;
}
export interface PendingRow {
  occurrence: Occurrence;
  ruleName: string;
  /** Mã lỗi khi chế độ tự ghi thất bại (REC-BR-008). */
  failure?: string;
}

/** Ngày đến hạn đầu tiên sau `today`; undefined nếu đã quá ngày kết thúc. */
export function nextDue(r: RecurringRule, today: string): string | undefined {
  for (let k = 0; k < 100_000; k++) {
    const d = dueDateAt(r, k);
    if (r.endDate && d > r.endDate) return undefined;
    if (d > today) return d;
  }
  return undefined;
}

/** Quy tắc đang chạy/tạm dừng trước, đã kết thúc sau cùng. */
export function buildRuleRows(rules: RecurringRule[], today: string): RuleRow[] {
  const order = { active: 0, paused: 1, ended: 2 } as const;
  return [...rules]
    .sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name))
    .map((rule) => ({ rule, nextDue: rule.status === 'active' ? nextDue(rule, today) : undefined }));
}

/** Các lần đang chờ xử lý, cũ nhất trước; chỉ của quy tắc còn tồn tại. */
export function buildPending(rules: RecurringRule[], occurrences: Occurrence[]): PendingRow[] {
  const name = new Map(rules.map((r) => [r.id, r.name]));
  return occurrences
    .filter((o) => o.status === 'pending' && name.has(o.ruleId))
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))
    .map((occurrence) => ({ occurrence, ruleName: name.get(occurrence.ruleId) ?? '', failure: occurrence.failure }));
}

export interface RuleFormState {
  name: string;
  kind: 'expense' | 'income';
  amountText: string;
  accountId?: string;
  categoryId?: string;
  frequency: Frequency;
  intervalText: string;
  startText: string;
  endText: string;
  mode: 'ask' | 'auto';
}
export type RuleFormResult =
  | { ok: true; input: { name: string; kind: 'expense' | 'income'; amountMinor: number; accountId: string; categoryId: string; frequency: Frequency; interval: number; startDate: string; endDate?: string; mode: 'ask' | 'auto' } }
  | { ok: false; errors: Partial<Record<'name' | 'amount' | 'account' | 'category' | 'interval' | 'start' | 'end', MessageKey>> };

/** Kiểm tra biểu mẫu quy tắc; số tiền theo tiền tệ của tài khoản được chọn. */
export function validateRuleForm(f: RuleFormState, accounts: Account[], categories: Category[], cfg: AppConfig): RuleFormResult {
  const errors: Partial<Record<'name' | 'amount' | 'account' | 'category' | 'interval' | 'start' | 'end', MessageKey>> = {};
  const acc = accounts.find((a) => a.id === f.accountId);
  if (!f.name.trim()) errors.name = 'error.name_required';
  if (!acc) errors.account = 'error.account_missing';
  const parsed = parseAmountText(f.amountText, cfg.currencies.find((c) => c.code === acc?.currency)?.exponent ?? 0, cfg.txn.amountSuffixes);
  const amount = parsed.ok ? parsed.minor : null;
  const amountErr = amountError(parsed, cfg.maxAmountMinor);
  if (amountErr) errors.amount = amountErr;
  const cat = categories.find((c) => c.id === f.categoryId);
  if (!cat || cat.type !== f.kind) errors.category = 'error.category_missing';
  const interval = /^\d{1,4}$/.test(f.intervalText.trim()) ? Number(f.intervalText.trim()) : 0;
  if (interval < 1) errors.interval = 'recurring.error.interval';
  const start = parseDateInput(f.startText);
  if (!start) errors.start = 'error.date_invalid';
  const end = f.endText.trim() ? parseDateInput(f.endText) : undefined;
  if (end === null) errors.end = 'error.date_invalid';
  else if (end && start && end < start) errors.end = 'recurring.error.end_before_start';
  if (Object.keys(errors).length > 0 || amount === null || !start || !acc || !cat) return { ok: false, errors };
  return { ok: true, input: { name: f.name.trim(), kind: f.kind, amountMinor: amount, accountId: acc.id, categoryId: cat.id, frequency: f.frequency, interval, startDate: start, endDate: end ?? undefined, mode: f.mode } };
}
