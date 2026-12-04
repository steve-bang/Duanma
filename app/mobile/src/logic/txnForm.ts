/**
 * Mục đích: kiểm tra biểu mẫu Thêm giao dịch và dựng đầu vào cho dịch vụ; chỉ logic thuần, không đụng UI.
 * Quy tắc liên quan: TXN-BR-002..005, TXN-BR-011/013, TXN-BR-014 (phí chuyển), GEC-001..003.
 * Phụ thuộc: @pfm/domain (kiểu), @pfm/config, ./format.
 */
import type { AppConfig } from '@pfm/config';
import type { Account } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountInput, parseDateInput } from './format';

export type TxnKind = 'expense' | 'income' | 'transfer';
export interface TxnFormState {
  kind: TxnKind;
  amountText: string;
  accountId?: string;
  toAccountId?: string;
  categoryId?: string;
  /** Ngày người dùng gõ, định dạng DD/MM/YYYY. */
  dateText: string;
  note: string;
  feeText: string;
  /** Khóa chống ghi trùng sinh một lần khi mở màn; bấm Lưu nhiều lần vẫn một giao dịch. */
  idempotencyKey: string;
}
export type FormErrors = Partial<
  Record<'amount' | 'date' | 'account' | 'toAccount' | 'category' | 'fee', MessageKey>
>;
export type FormResult =
  | { ok: true; input: Record<string, unknown>; fee?: { amountMinor: number; categoryId: string } }
  | { ok: false; errors: FormErrors };

/** Tiền tệ của tài khoản đã chọn (mặc định tiền tệ gốc). */
export function currencyOfAccount(
  accounts: Account[],
  id: string | undefined,
  cfg: AppConfig,
): string {
  return accounts.find((a) => a.id === id)?.currency ?? cfg.baseCurrency;
}

/**
 * Kiểm tra biểu mẫu. Chặn sớm các lỗi hiển nhiên; luật đầy đủ (số dư, lưu trữ…) do domain kiểm tra khi lưu.
 * @param feeCategoryId danh mục chi phí dùng cho phí chuyển tiền (nếu có nhập phí)
 */
export function validateTxnForm(
  f: TxnFormState,
  accounts: Account[],
  cfg: AppConfig,
  feeCategoryId?: string,
): FormResult {
  const errors: FormErrors = {};
  const cur = currencyOfAccount(accounts, f.accountId, cfg);
  const exp = cfg.currencies.find((c) => c.code === cur)?.exponent ?? 0;
  const amount = parseAmountInput(f.amountText, exp);
  // Chuỗi toàn chữ số nhưng quá lớn để đọc an toàn → báo vượt giới hạn, không báo "bằng 0".
  const overflow = amount === null && /^\d[\d.]{15,}$/.test(f.amountText.trim());
  if (overflow) errors.amount = 'error.amount_too_large';
  else if (amount === null || amount === 0) errors.amount = 'error.amount_zero';
  else if (amount > cfg.maxAmountMinor) errors.amount = 'error.amount_too_large';
  const date = parseDateInput(f.dateText);
  if (!date) errors.date = 'error.date_invalid';
  if (!f.accountId) errors.account = 'error.account_missing';
  if (f.kind === 'transfer') {
    if (!f.toAccountId) errors.toAccount = 'error.account_missing';
    else if (f.toAccountId === f.accountId) errors.toAccount = 'error.transfer_same_account';
    else if (currencyOfAccount(accounts, f.toAccountId, cfg) !== cur)
      errors.toAccount = 'error.currency_mismatch';
  } else if (!f.categoryId) errors.category = 'error.category_missing';

  let fee: { amountMinor: number; categoryId: string } | undefined;
  if (f.kind === 'transfer' && f.feeText.trim()) {
    const fm = parseAmountInput(f.feeText, exp);
    if (fm === null || !feeCategoryId)
      errors.fee = fm === null ? 'error.amount_negative' : 'error.category_missing';
    else if (fm > 0) fee = { amountMinor: fm, categoryId: feeCategoryId };
  }
  if (Object.keys(errors).length > 0 || amount === null) return { ok: false, errors };

  const common = {
    date,
    description: f.note.trim() || undefined,
    idempotencyKey: f.idempotencyKey,
  };
  if (f.kind === 'transfer')
    return {
      ok: true,
      input: {
        type: 'transfer',
        fromAccountId: f.accountId,
        toAccountId: f.toAccountId,
        amountMinor: amount,
        ...common,
      },
      fee,
    };
  return {
    ok: true,
    input: {
      type: f.kind,
      accountId: f.accountId,
      categoryId: f.categoryId,
      amountMinor: amount,
      ...common,
    },
  };
}
