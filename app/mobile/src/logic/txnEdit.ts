/**
 * Mục đích: kiểm tra biểu mẫu Sửa giao dịch và dựng bản vá cho LedgerService.editTxn (logic thuần).
 * Quy tắc liên quan: TXN-BR (sửa → kiểm tra lại luật), TXN-EC-018 (khóa lạc quan theo version).
 * Giới hạn (D-20, sửa bởi D-62): sửa số tiền, ngày, ghi chú, danh mục và tài khoản cùng loại tiền (chi/thu); không đổi loại; hoàn tiền, điều chỉnh, trả nợ chỉ xóa/khôi phục.
 * Phụ thuộc: @pfm/domain, @pfm/config, @pfm/i18n, ./format.
 */
import type { AppConfig } from '@pfm/config';
import type { Account, Txn } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';
import { amountError } from './txnForm';
import { amountToText, formatDate, parseAmountText, parseDateInput } from './format';

export interface EditFormState {
  amountText: string;
  dateText: string;
  note: string;
  categoryId?: string;
  /** Tài khoản của giao dịch thu/chi (đổi được trong cùng loại tiền). */
  accountId?: string;
  /** Số tiền nhận của chuyển khoản khác tiền tệ (theo tiền tệ tài khoản nhận). */
  toAmountText?: string;
}
export type EditErrors = Partial<Record<'amount' | 'date' | 'category' | 'toAmount', MessageKey>>;
export type EditResult =
  | { ok: true; patch: Record<string, unknown> }
  | { ok: false; errors: EditErrors };

/** Giao dịch loại này có sửa trực tiếp được trên UI không. */
export function isEditable(x: Txn): boolean {
  return x.type === 'expense' || x.type === 'income' || x.type === 'transfer';
}

/** Giá trị ban đầu của biểu mẫu từ giao dịch hiện có (chỉ gọi khi isEditable). */
export function initialEditForm(x: Txn, accounts: Account[], cfg: AppConfig): EditFormState {
  if (!isEditable(x) || x.type === 'adjustment' || x.type === 'refund' || x.type === 'debt_repayment')
    return { amountText: '', dateText: formatDate(x.date), note: '' };
  const accId = x.type === 'transfer' ? x.fromAccountId : x.accountId;
  const exp = cfg.currencies.find((c) => c.code === accounts.find((a) => a.id === accId)?.currency)?.exponent ?? 0;
  const toExp =
    x.type === 'transfer' && x.toAmountMinor !== undefined
      ? (cfg.currencies.find((c) => c.code === accounts.find((a) => a.id === x.toAccountId)?.currency)?.exponent ?? 0)
      : 0;
  return {
    amountText: amountToText(x.amountMinor, exp),
    ...(x.type === 'transfer' && x.toAmountMinor !== undefined
      ? { toAmountText: amountToText(x.toAmountMinor, toExp) }
      : {}),
    accountId: x.type === 'transfer' ? undefined : x.accountId,
    dateText: formatDate(x.date),
    note: x.description ?? '',
    categoryId: x.type === 'transfer' ? undefined : x.categoryId,
  };
}

/** Kiểm tra và dựng bản vá; chỉ đưa vào bản vá những trường thật sự đổi. */
export function buildEditPatch(x: Txn, f: EditFormState, accounts: Account[], cfg: AppConfig): EditResult {
  const errors: EditErrors = {};
  if (x.type === 'adjustment' || x.type === 'refund' || x.type === 'debt_repayment') return { ok: false, errors };
  const accId = x.type === 'transfer' ? x.fromAccountId : x.accountId;
  const exp = cfg.currencies.find((c) => c.code === accounts.find((a) => a.id === accId)?.currency)?.exponent ?? 0;
  const parsed = parseAmountText(f.amountText, exp, cfg.txn.amountSuffixes);
  const amount = parsed.ok ? parsed.minor : null;
  const amountErr = amountError(parsed, cfg.maxAmountMinor);
  if (amountErr) errors.amount = amountErr;
  const date = parseDateInput(f.dateText);
  if (!date) errors.date = 'error.date_invalid';
  if (x.type !== 'transfer' && !f.categoryId) errors.category = 'error.category_missing';
  // Chuyển khoản khác tiền tệ: sửa được cả số tiền nhận (không để tỷ giá thực tế đổi ngầm khi chỉ sửa số tiền gửi).
  let toAmount: number | undefined;
  if (x.type === 'transfer' && x.toAmountMinor !== undefined) {
    const toCur = accounts.find((a) => a.id === x.toAccountId)?.currency;
    const toExp = cfg.currencies.find((c) => c.code === toCur)?.exponent ?? 0;
    const tp = parseAmountText(f.toAmountText ?? '', toExp, cfg.txn.amountSuffixes);
    const te = amountError(tp, cfg.maxAmountMinor);
    if (te) errors.toAmount = te;
    else if (tp.ok) toAmount = tp.minor;
  }
  if (Object.keys(errors).length > 0 || amount === null || !date) return { ok: false, errors };

  const patch: Record<string, unknown> = {};
  if (amount !== x.amountMinor) patch.amountMinor = amount;
  if (toAmount !== undefined && x.type === 'transfer' && toAmount !== x.toAmountMinor)
    patch.toAmountMinor = toAmount;
  if (date !== x.date) patch.date = date;
  const note = f.note.trim() || undefined;
  if (note !== (x.description || undefined)) patch.description = note;
  if (x.type !== 'transfer' && f.categoryId !== x.categoryId) patch.categoryId = f.categoryId;
  if (x.type !== 'transfer' && f.accountId && f.accountId !== x.accountId) patch.accountId = f.accountId;
  return { ok: true, patch };
}
