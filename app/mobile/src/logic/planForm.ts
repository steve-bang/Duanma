/**
 * Mục đích: kiểm tra biểu mẫu Ngân sách / Mục tiêu / Đóng góp và dựng đầu vào cho PlanService (logic thuần).
 * Quy tắc liên quan: BUD-BR-002..005, GOAL-BR-003..005, GEC-001..003.
 * Phụ thuộc: ./format, @pfm/config, @pfm/i18n.
 */
import type { AppConfig } from '@pfm/config';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountInput, parseDateInput } from './format';

const exponentOfBase = (cfg: AppConfig) => cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;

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
  const amount = parseAmountInput(f.amountText, exponentOfBase(cfg));
  if (amount === null || amount === 0) errors.amount = 'error.amount_zero';
  else if (amount > cfg.maxAmountMinor) errors.amount = 'error.amount_too_large';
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
  const exp = exponentOfBase(cfg);
  const target = parseAmountInput(f.targetText, exp);
  const current = f.currentText.trim() ? parseAmountInput(f.currentText, exp) : 0;
  if (!f.name.trim()) errors.name = 'goal.error.name';
  if (target === null || target === 0) errors.target = 'error.amount_zero';
  else if (target > cfg.maxAmountMinor) errors.target = 'error.amount_too_large';
  if (current === null) errors.current = 'error.amount_negative';
  const date = f.dateText.trim() ? parseDateInput(f.dateText) : undefined;
  if (date === null) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || target === null || current === null) return { ok: false, errors };
  return { ok: true, input: { name: f.name.trim(), targetMinor: target, currentMinor: current, targetDate: date ?? undefined } };
}

/** Đóng góp: số tiền > 0 theo tiền tệ gốc. */
export function validateContribution(amountText: string, cfg: AppConfig): { ok: true; amountMinor: number } | { ok: false; error: MessageKey } {
  const a = parseAmountInput(amountText, exponentOfBase(cfg));
  if (a === null || a === 0) return { ok: false, error: 'error.amount_zero' };
  if (a > cfg.maxAmountMinor) return { ok: false, error: 'error.amount_too_large' };
  return { ok: true, amountMinor: a };
}
