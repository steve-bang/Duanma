/**
 * Mục đích: kiểm tra biểu mẫu Tài sản / Khoản nợ / Trả nợ / Cập nhật dư nợ (logic thuần, trả khóa lỗi i18n).
 * Quy tắc liên quan: AST-BR-003..010, LIA-BR-003/009..012, GEC-001..003.
 * Phụ thuộc: ./format, @pfm/config, @pfm/i18n.
 */
import type { AppConfig } from '@pfm/config';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountInput, parseDateInput } from './format';

type Errs<K extends string> = Partial<Record<K, MessageKey>>;
const exp = (cfg: AppConfig, currency: string) => cfg.currencies.find((c) => c.code === currency)?.exponent ?? 0;
const checkAmount = (v: number | null, cfg: AppConfig, allowZero: boolean): MessageKey | undefined => {
  if (v === null) return 'error.amount_format';
  if (v === 0 && !allowZero) return 'error.amount_zero';
  if (v > cfg.maxAmountMinor) return 'error.amount_too_large';
  return undefined;
};

/** "9,5" hoặc "9.5" → 9.5; rỗng → undefined (không có lãi suất); sai/âm → null. */
export function parsePercent(text: string): number | undefined | null {
  const t = text.trim().replace(',', '.');
  if (!t) return undefined;
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const n = Number(t);
  return n > 1000 ? null : n;
}

export interface AssetFormState { name: string; type: string; valueText: string; currency: string; dateText: string }
export type AssetFormResult =
  | { ok: true; input: { name: string; type: string; valueMinor: number; currency: string; acquiredOn?: string } }
  | { ok: false; errors: Errs<'name' | 'value' | 'date'> };

export function validateAssetForm(f: AssetFormState, cfg: AppConfig): AssetFormResult {
  const errors: Errs<'name' | 'value' | 'date'> = {};
  if (!f.name.trim()) errors.name = 'error.name_required';
  const v = parseAmountInput(f.valueText, exp(cfg, f.currency));
  const ve = checkAmount(v, cfg, true);
  if (ve) errors.value = ve;
  const date = f.dateText.trim() ? parseDateInput(f.dateText) : undefined;
  if (date === null) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || v === null) return { ok: false, errors };
  return { ok: true, input: { name: f.name.trim(), type: f.type, valueMinor: v, currency: f.currency, acquiredOn: date ?? undefined } };
}

export interface RevalueFormState { valueText: string; dateText: string; note: string; currency: string }
export type RevalueResult =
  | { ok: true; valueMinor: number; asOf: string; note?: string }
  | { ok: false; errors: Errs<'value' | 'date'> };

export function validateRevalueForm(f: RevalueFormState, cfg: AppConfig): RevalueResult {
  const errors: Errs<'value' | 'date'> = {};
  const v = parseAmountInput(f.valueText, exp(cfg, f.currency));
  const ve = checkAmount(v, cfg, true);
  if (ve) errors.value = ve;
  const asOf = parseDateInput(f.dateText);
  if (!asOf) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || v === null || !asOf) return { ok: false, errors };
  return { ok: true, valueMinor: v, asOf, note: f.note.trim() || undefined };
}

export interface LiabilityFormState { name: string; type: string; outstandingText: string; currency: string; rateText: string; dueText: string; feeText?: string }
export type LiabilityFormResult =
  | { ok: true; input: { name: string; type: string; outstandingMinor: number; currency: string; annualRatePct?: number; dueDate?: string; earlyFeePct?: number } }
  | { ok: false; errors: Errs<'name' | 'outstanding' | 'rate' | 'due' | 'fee'> };

export function validateLiabilityForm(f: LiabilityFormState, cfg: AppConfig): LiabilityFormResult {
  const errors: Errs<'name' | 'outstanding' | 'rate' | 'due' | 'fee'> = {};
  if (!f.name.trim()) errors.name = 'error.name_required';
  const o = parseAmountInput(f.outstandingText, exp(cfg, f.currency));
  const oe = checkAmount(o, cfg, false);
  if (oe) errors.outstanding = oe;
  const rate = parsePercent(f.rateText);
  if (rate === null) errors.rate = 'error.rate_invalid';
  const fee = parsePercent(f.feeText ?? '');
  if (fee === null || (fee !== undefined && fee > 100)) errors.fee = 'error.rate_invalid';
  const due = f.dueText.trim() ? parseDateInput(f.dueText) : undefined;
  if (due === null) errors.due = 'error.date_invalid';
  if (Object.keys(errors).length > 0 || o === null) return { ok: false, errors };
  return { ok: true, input: { name: f.name.trim(), type: f.type, outstandingMinor: o, currency: f.currency, annualRatePct: rate ?? undefined, dueDate: due ?? undefined, earlyFeePct: fee ?? undefined } };
}

export interface RepayFormState { principalText: string; interestText: string; currency: string }
export type RepayResult =
  | { ok: true; principalMinor: number; interestMinor: number }
  | { ok: false; errors: Errs<'principal' | 'interest'> };

/** Trả nợ: gốc > 0 và không vượt dư nợ; lãi tùy chọn (>= 0). */
export function validateRepayForm(f: RepayFormState, outstandingMinor: number, cfg: AppConfig): RepayResult {
  const errors: Errs<'principal' | 'interest'> = {};
  const e = exp(cfg, f.currency);
  const p = parseAmountInput(f.principalText, e);
  const pe = checkAmount(p, cfg, false);
  if (pe) errors.principal = pe;
  else if (p !== null && p > outstandingMinor) errors.principal = 'error.repay_exceeds';
  const i = f.interestText.trim() ? parseAmountInput(f.interestText, e) : 0;
  if (i === null) errors.interest = 'error.amount_format';
  else if (i > cfg.maxAmountMinor) errors.interest = 'error.amount_too_large';
  if (Object.keys(errors).length > 0 || p === null || i === null) return { ok: false, errors };
  return { ok: true, principalMinor: p, interestMinor: i };
}

export type AdjustResult =
  | { ok: true; newMinor: number; reason: string }
  | { ok: false; errors: Errs<'amount' | 'reason'> };

/** Cập nhật dư nợ: số mới >= 0 và lý do bắt buộc. */
export function validateAdjustForm(amountText: string, reason: string, currency: string, cfg: AppConfig): AdjustResult {
  const errors: Errs<'amount' | 'reason'> = {};
  const v = parseAmountInput(amountText, exp(cfg, currency));
  const ve = checkAmount(v, cfg, true);
  if (ve) errors.amount = ve;
  if (!reason.trim()) errors.reason = 'error.reason_required';
  if (Object.keys(errors).length > 0 || v === null) return { ok: false, errors };
  return { ok: true, newMinor: v, reason: reason.trim() };
}

export interface AssetEditState { name: string; type: string; dateText: string }
export type AssetEditResult =
  | { ok: true; patch: { name: string; type: string; acquiredOn?: string } }
  | { ok: false; errors: Errs<'name' | 'date'> };

/** Sửa tài sản: tên bắt buộc, ngày sở hữu tùy chọn (giá trị đổi bằng định giá lại để có lịch sử). */
export function validateAssetEdit(f: AssetEditState): AssetEditResult {
  const errors: Errs<'name' | 'date'> = {};
  if (!f.name.trim()) errors.name = 'error.name_required';
  const date = f.dateText.trim() ? parseDateInput(f.dateText) : undefined;
  if (date === null) errors.date = 'error.date_invalid';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, patch: { name: f.name.trim(), type: f.type, acquiredOn: date ?? undefined } };
}

export interface LiabilityEditState { name: string; type: string; rateText: string; dueText: string; feeText?: string }
export type LiabilityEditResult =
  | { ok: true; patch: { name: string; type: string; annualRatePct?: number; dueDate?: string; earlyFeePct?: number } }
  | { ok: false; errors: Errs<'name' | 'rate' | 'due' | 'fee'> };

/** Sửa khoản nợ: tên bắt buộc; lãi suất và hạn tùy chọn (dư nợ đổi bằng "Cập nhật dư nợ"). */
export function validateLiabilityEdit(f: LiabilityEditState): LiabilityEditResult {
  const errors: Errs<'name' | 'rate' | 'due' | 'fee'> = {};
  if (!f.name.trim()) errors.name = 'error.name_required';
  const rate = parsePercent(f.rateText);
  if (rate === null) errors.rate = 'error.rate_invalid';
  const fee = parsePercent(f.feeText ?? '');
  if (fee === null || (fee !== undefined && fee > 100)) errors.fee = 'error.rate_invalid';
  const due = f.dueText.trim() ? parseDateInput(f.dueText) : undefined;
  if (due === null) errors.due = 'error.date_invalid';
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, patch: { name: f.name.trim(), type: f.type, annualRatePct: rate ?? undefined, dueDate: due ?? undefined, earlyFeePct: fee ?? undefined } };
}
