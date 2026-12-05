/**
 * Mục đích: kiểm tra biểu mẫu Gia đình — ngân sách chung, mục tiêu chung, đóng góp, mã lời mời (logic thuần, trả khóa lỗi i18n).
 * Quy tắc liên quan: FAM-BR-003/010, GEC-001..003. Phụ thuộc: ./format, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountInput, parseDateInput } from './format';

type Errs<K extends string> = Partial<Record<K, MessageKey>>;
const exp = (cfg: AppConfig) => cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;
const amountError = (v: number | null, cfg: AppConfig): MessageKey | undefined =>
  v === null ? 'error.amount_format' : v === 0 ? 'error.amount_zero' : v > cfg.maxAmountMinor ? 'error.amount_too_large' : undefined;

export type AmountResult = { ok: true; amountMinor: number } | { ok: false; error: MessageKey };
/** Số tiền > 0 bằng tiền tệ gốc (ngân sách chung). */
export function validateFamilyAmount(text: string, cfg: AppConfig): AmountResult {
  const v = parseAmountInput(text, exp(cfg));
  const e = amountError(v, cfg);
  return e || v === null ? { ok: false, error: e ?? 'error.amount_format' } : { ok: true, amountMinor: v };
}

export type GoalFormResult =
  | { ok: true; name: string; targetMinor: number }
  | { ok: false; errors: Errs<'name' | 'target'> };
export function validateGoalForm(f: { name: string; targetText: string }, cfg: AppConfig): GoalFormResult {
  const errors: Errs<'name' | 'target'> = {};
  if (!f.name.trim()) errors.name = 'error.name_required';
  const a = validateFamilyAmount(f.targetText, cfg);
  if (!a.ok) errors.target = a.error;
  if (Object.keys(errors).length > 0 || !a.ok) return { ok: false, errors };
  return { ok: true, name: f.name.trim(), targetMinor: a.amountMinor };
}

export type ContributionResult =
  | { ok: true; amountMinor: number; date: string }
  | { ok: false; errors: Errs<'amount' | 'date'> };
/** Đóng góp: số tiền > 0; ngày để trống = hôm nay. */
export function validateContribution(f: { amountText: string; dateText: string }, today: string, cfg: AppConfig): ContributionResult {
  const errors: Errs<'amount' | 'date'> = {};
  const a = validateFamilyAmount(f.amountText, cfg);
  if (!a.ok) errors.amount = a.error;
  const date = f.dateText.trim() ? parseDateInput(f.dateText) : today;
  if (date === null) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || !a.ok || date === null) return { ok: false, errors };
  return { ok: true, amountMinor: a.amountMinor, date };
}

/** Phần trăm đã dùng/đạt, làm tròn, không âm; hạn mức 0/không có → 0. */
export function pctOf(part: number, whole: number | null): number {
  return whole && whole > 0 ? Math.max(0, Math.round((part / whole) * 100)) : 0;
}

export type SharedTxnResult =
  | { ok: true; input: { type: 'expense' | 'income'; categoryId: string; amountMinor: number; date: string; description?: string } }
  | { ok: false; errors: Errs<'amount' | 'category' | 'date'> };
/** Giao dịch ghi vào tài khoản chung: số tiền > 0 theo tiền tệ tài khoản, bắt buộc danh mục; ngày trống = hôm nay. */
export function validateSharedTxn(
  f: { type: 'expense' | 'income'; amountText: string; categoryId?: string; dateText: string; note: string },
  exponent: number,
  today: string,
  cfg: AppConfig,
): SharedTxnResult {
  const errors: Errs<'amount' | 'category' | 'date'> = {};
  const v = parseAmountInput(f.amountText, exponent);
  const ae = amountError(v, cfg);
  if (ae || v === null) errors.amount = ae ?? 'error.amount_format';
  if (!f.categoryId) errors.category = 'error.category_missing';
  const date = f.dateText.trim() ? parseDateInput(f.dateText) : today;
  if (date === null) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || v === null || date === null || !f.categoryId) return { ok: false, errors };
  return {
    ok: true,
    input: { type: f.type, categoryId: f.categoryId, amountMinor: v, date, ...(f.note.trim() ? { description: f.note.trim() } : {}) },
  };
}

export type BudgetEditResult =
  | { ok: true; totalMinor: number; categories: { name: string; amountMinor: number }[] }
  | { ok: false; total?: MessageKey; cats: Record<string, MessageKey>; sum?: MessageKey };
/** Ngân sách chung: hạn mức tổng > 0; hạn mức từng danh mục tùy chọn (trống = bỏ); tổng danh mục không vượt tổng. */
export function validateBudgetEdit(f: { totalText: string; cats: Record<string, string> }, cfg: AppConfig): BudgetEditResult {
  const total = validateFamilyAmount(f.totalText, cfg);
  const cats: Record<string, MessageKey> = {};
  const out: { name: string; amountMinor: number }[] = [];
  for (const [name, text] of Object.entries(f.cats)) {
    if (!text.trim()) continue;
    const a = validateFamilyAmount(text, cfg);
    if (a.ok) out.push({ name, amountMinor: a.amountMinor });
    else cats[name] = a.error;
  }
  const sum = out.reduce((s, c) => s + c.amountMinor, 0);
  const sumErr = total.ok && sum > total.amountMinor ? ('family.budget.sum_error' as MessageKey) : undefined;
  if (!total.ok || Object.keys(cats).length > 0 || sumErr)
    return { ok: false, ...(total.ok ? {} : { total: total.error }), cats, ...(sumErr ? { sum: sumErr } : {}) };
  return { ok: true, totalMinor: total.amountMinor, categories: out };
}

/** Mức hạn mức theo ngưỡng cấu hình `budgetWarnThresholds` (đầu = sắp vượt, cuối = vượt). */
export function limitLevel(spent: number, limit: number, thresholds: number[]): 'ok' | 'near' | 'over' {
  if (limit <= 0) return 'ok';
  const r = spent / limit;
  const over = thresholds[thresholds.length - 1] ?? 1;
  const near = thresholds[0] ?? over;
  return r >= over ? 'over' : r >= near ? 'near' : 'ok';
}
