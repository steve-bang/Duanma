/**
 * Mục đích: kiểm tra biểu mẫu Ngân sách / Mục tiêu / Đóng góp và dựng đầu vào cho PlanService (logic thuần).
 * Quy tắc liên quan: BUD-BR-002..005, GOAL-BR-003..005, GEC-001..003.
 * Phụ thuộc: ./format, @pfm/config, @pfm/i18n.
 */
import type { AppConfig } from '@pfm/config';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountText, parseDateInput } from './format';
import { amountError } from './txnForm';

const exponentOfBase = (cfg: AppConfig) => cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;

/** Đọc số tiền theo tiền tệ gốc (nhận hậu tố k/tr theo cấu hình) và lỗi hiển thị tương ứng. */
function readAmount(text: string, cfg: AppConfig): { minor: number | null; error?: MessageKey } {
  const p = parseAmountText(text, exponentOfBase(cfg), cfg.txn.amountSuffixes);
  return { minor: p.ok ? p.minor : null, error: amountError(p, cfg.maxAmountMinor) };
}

export interface BudgetFormState {
  amountText: string;
  /** true = ngân sách tổng; false = theo danh mục đã chọn. */
  total: boolean;
  categoryIds: string[];
}
export type BudgetFormResult =
  | { ok: true; amountMinor: number; scope: 'total' | string[] }
  | { ok: false; errors: Partial<Record<'amount' | 'category', MessageKey>> };

/** Ngân sách luôn tính theo tiền tệ gốc (cấu hình). */
export function validateBudgetForm(f: BudgetFormState, cfg: AppConfig): BudgetFormResult {
  const errors: Partial<Record<'amount' | 'category', MessageKey>> = {};
  const { minor: amount, error: amountErr } = readAmount(f.amountText, cfg);
  if (amountErr) errors.amount = amountErr;
  if (!f.total && f.categoryIds.length === 0) errors.category = 'error.category_missing';
  if (Object.keys(errors).length > 0 || amount === null) return { ok: false, errors };
  return { ok: true, amountMinor: amount, scope: f.total ? 'total' : f.categoryIds };
}

export interface GoalFormState {
  name: string;
  targetText: string;
  currentText: string;
  /** DD/MM/YYYY hoặc rỗng (không đặt hạn). */
  dateText: string;
}
export type GoalFormResult =
  | { ok: true; input: { name: string; targetMinor: number; currentMinor: number; targetDate?: string } }
  | { ok: false; errors: Partial<Record<'name' | 'target' | 'current' | 'date', MessageKey>> };

export function validateGoalForm(f: GoalFormState, cfg: AppConfig): GoalFormResult {
  const errors: Partial<Record<'name' | 'target' | 'current' | 'date', MessageKey>> = {};
  const { minor: target, error: targetErr } = readAmount(f.targetText, cfg);
  const cur = f.currentText.trim() ? readAmount(f.currentText, cfg) : { minor: 0 as number | null };
  const current = cur.minor;
  if (!f.name.trim()) errors.name = 'goal.error.name';
  if (targetErr) errors.target = targetErr;
  if (current === null) errors.current = 'error.amount_format';
  const date = f.dateText.trim() ? parseDateInput(f.dateText) : undefined;
  if (date === null) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || target === null || current === null) return { ok: false, errors };
  return { ok: true, input: { name: f.name.trim(), targetMinor: target, currentMinor: current, targetDate: date ?? undefined } };
}

/** Đóng góp: số tiền > 0 theo tiền tệ gốc. */
export function validateContribution(amountText: string, cfg: AppConfig): { ok: true; amountMinor: number } | { ok: false; error: MessageKey } {
  const { minor: a, error } = readAmount(amountText, cfg);
  if (error || a === null) return { ok: false, error: error ?? 'error.amount_format' };
  return { ok: true, amountMinor: a };
}
