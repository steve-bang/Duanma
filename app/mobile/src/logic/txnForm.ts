/**
 * Mục đích: kiểm tra biểu mẫu Thêm giao dịch và dựng đầu vào cho dịch vụ; chỉ logic thuần, không đụng UI.
 * Quy tắc liên quan: TXN-BR-002..005, TXN-BR-011/013, TXN-BR-014 (phí chuyển), GEC-001..003.
 * Phụ thuộc: @pfm/domain (kiểu), @pfm/config, ./format.
 */
import type { AppConfig } from '@pfm/config';
import { refundableRemaining, type Account, type Category, type Txn } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';
import { amountToText, formatDate, localToday, parseAmountText, parseDateInput, type AmountParse } from './format';

export type TxnKind = 'expense' | 'income' | 'transfer' | 'refund';
export interface TxnFormState {
  kind: TxnKind;
  amountText: string;
  accountId?: string;
  toAccountId?: string;
  categoryId?: string;
  /** Giao dịch chi gốc được hoàn (tùy chọn); không chọn thì bắt buộc có danh mục (TXN-BR-025). */
  refundOfId?: string;
  /** Ngày người dùng gõ, định dạng DD/MM/YYYY. */
  dateText: string;
  note: string;
  feeText: string;
  /** Số tiền nhận (theo tiền tệ tài khoản nhận) khi chuyển giữa hai tài khoản khác tiền tệ. */
  toAmountText?: string;
  /** Danh mục của phí chuyển tiền; bỏ trống hoặc `FEE_AUTO` = danh mục phí mặc định theo cấu hình. */
  feeCategoryId?: string;
  /** Khóa chống ghi trùng sinh một lần khi mở màn; bấm Lưu nhiều lần vẫn một giao dịch. */
  idempotencyKey: string;
}
/** Giá trị đại diện "danh mục phí mặc định (tự tạo nếu chưa có)" trong ô chọn danh mục phí. */
export const FEE_AUTO = '__fee_auto__';

export type FormErrors = Partial<
  Record<'amount' | 'date' | 'account' | 'toAccount' | 'toAmount' | 'category' | 'fee', MessageKey>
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
  const parsed = parseAmountText(f.amountText, exp, cfg.txn.amountSuffixes);
  const amount = parsed.ok ? parsed.minor : null;
  const amountErr = amountError(parsed, cfg.maxAmountMinor);
  if (amountErr) errors.amount = amountErr;
  let toAmount: number | undefined;
  const date = parseDateInput(f.dateText);
  if (!date) errors.date = 'error.date_invalid';
  if (!f.accountId) errors.account = 'error.account_missing';
  if (f.kind === 'transfer') {
    if (!f.toAccountId) errors.toAccount = 'error.account_missing';
    else if (f.toAccountId === f.accountId) errors.toAccount = 'error.transfer_same_account';
    else if (currencyOfAccount(accounts, f.toAccountId, cfg) !== cur) {
      // Khác tiền tệ: bắt buộc nhập số tiền nhận (tỷ giá thực tế do người dùng chốt, không đoán).
      const toCur = currencyOfAccount(accounts, f.toAccountId, cfg);
      const toExp = cfg.currencies.find((c) => c.code === toCur)?.exponent ?? 0;
      const tp = parseAmountText(f.toAmountText ?? '', toExp, cfg.txn.amountSuffixes);
      const te = amountError(tp, cfg.maxAmountMinor);
      if (te) errors.toAmount = te;
      else if (tp.ok) toAmount = tp.minor;
    }
  } else if (f.kind === 'refund') {
    if (!f.refundOfId && !f.categoryId) errors.category = 'error.category_missing';
  } else if (!f.categoryId) errors.category = 'error.category_missing';

  let fee: { amountMinor: number; categoryId: string } | undefined;
  if (f.kind === 'transfer' && f.feeText.trim()) {
    const fp = parseAmountText(f.feeText, exp, cfg.txn.amountSuffixes);
    if (!fp.ok) errors.fee = fp.reason === 'overflow' ? 'error.amount_too_large' : 'error.amount_format';
    else if (fp.minor > cfg.maxAmountMinor) errors.fee = 'error.amount_too_large';
    else if (!feeCategoryId) errors.fee = 'error.category_missing';
    else if (fp.minor > 0) fee = { amountMinor: fp.minor, categoryId: feeCategoryId };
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
        ...(toAmount !== undefined ? { toAmountMinor: toAmount } : {}),
        ...common,
      },
      fee,
    };
  if (f.kind === 'refund')
    return {
      ok: true,
      input: {
        type: 'refund',
        accountId: f.accountId,
        amountMinor: amount,
        ...(f.refundOfId ? { refundOfId: f.refundOfId } : { categoryId: f.categoryId }),
        ...common,
      },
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

/**
 * Các giao dịch chi còn có thể hoàn (còn lại > 0), mới nhất trước, tối đa `limit` (TXN-EC-014).
 * @returns id, tài khoản gốc và số còn hoàn được (đơn vị nhỏ nhất)
 */
export function refundCandidates(
  txns: Txn[],
  limit = 10,
): { id: string; accountId: string; remainingMinor: number; date: string }[] {
  return txns
    .filter((x) => x.type === 'expense' && !x.deletedAt)
    .map((x) => ({
      id: x.id,
      accountId: 'accountId' in x ? x.accountId : '',
      remainingMinor: refundableRemaining(x, txns),
      date: x.date,
    }))
    .filter((x) => x.remainingMinor > 0)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limit);
}

/** Lỗi số tiền để hiện dưới ô nhập: sai định dạng khác với bằng 0 và khác với quá lớn. */
export function amountError(p: AmountParse, maxMinor: number): MessageKey | undefined {
  if (!p.ok) {
    if (p.reason === 'overflow') return 'error.amount_too_large';
    return p.reason === 'empty' ? 'error.amount_zero' : 'error.amount_format';
  }
  if (p.minor === 0) return 'error.amount_zero';
  return p.minor > maxMinor ? 'error.amount_too_large' : undefined;
}

/** Cách dùng một danh mục theo tên: dùng lại, khôi phục (đang lưu trữ) hoặc tạo mới. So tên không phân biệt hoa thường. */
export function resolveNamedCategory(
  cats: Pick<Category, 'id' | 'name' | 'type' | 'archived'>[],
  name: string,
  type: 'expense' | 'income',
): { kind: 'use' | 'restore'; id: string } | { kind: 'create' } {
  const n = name.trim().toLowerCase();
  const same = cats.filter((c) => c.type === type && c.name.trim().toLowerCase() === n);
  const live = same.find((c) => !c.archived);
  if (live) return { kind: 'use', id: live.id };
  const old = same[0];
  return old ? { kind: 'restore', id: old.id } : { kind: 'create' };
}

/**
 * Gợi ý tài khoản/danh mục khi mở form: lấy từ giao dịch gần nhất cùng loại còn dùng được;
 * chưa có lịch sử mà chỉ có một tài khoản thì chọn luôn tài khoản đó. `txns` mới nhất trước.
 */
export function suggestDefaults(
  txns: Txn[],
  accounts: Pick<Account, 'id' | 'archived'>[],
  cats: Pick<Category, 'id' | 'type' | 'archived'>[],
  kind: TxnKind,
): { accountId?: string; toAccountId?: string; categoryId?: string } {
  const okAcc = (id: string | undefined) => !!id && accounts.some((a) => a.id === id && !a.archived);
  const okCat = (id: string | undefined, type: string) =>
    !!id && cats.some((c) => c.id === id && !c.archived && c.type === type);
  const type = kind === 'refund' ? 'refund' : kind;
  for (const x of txns) {
    if (x.deletedAt || x.type !== type || x.feeOfId) continue;
    if (x.type === 'transfer') {
      if (okAcc(x.fromAccountId) && okAcc(x.toAccountId))
        return { accountId: x.fromAccountId, toAccountId: x.toAccountId };
      continue;
    }
    if (x.type === 'expense' || x.type === 'income') {
      if (!okAcc(x.accountId)) continue;
      return { accountId: x.accountId, ...(okCat(x.categoryId, x.type) ? { categoryId: x.categoryId } : {}) };
    }
    if (x.type === 'refund' && okAcc(x.accountId)) return { accountId: x.accountId };
  }
  const active = accounts.filter((a) => !a.archived);
  return active.length === 1 && active[0] ? { accountId: active[0].id } : {};
}

/** Ngày nhanh cho ô ngày: hôm nay / hôm qua, dạng DD/MM/YYYY theo giờ địa phương. */
export function quickDateText(which: 'today' | 'yesterday', now: Date): string {
  // Trừ đúng 24 giờ rồi quy theo múi giờ ứng dụng (múi giờ cấu hình không đổi giờ mùa hè).
  return formatDate(localToday(which === 'yesterday' ? new Date(now.getTime() - 86_400_000) : now));
}

/** Biểu mẫu điền sẵn từ một giao dịch để nhân bản (ngày = hôm nay, khóa chống trùng mới). */
export function duplicateForm(
  x: Txn,
  accounts: Account[],
  cfg: AppConfig,
  now: Date,
  idempotencyKey: string,
): TxnFormState | undefined {
  if (x.type !== 'expense' && x.type !== 'income' && x.type !== 'transfer') return undefined;
  const accId = x.type === 'transfer' ? x.fromAccountId : x.accountId;
  const cur = currencyOfAccount(accounts, accId, cfg);
  const exp = cfg.currencies.find((c) => c.code === cur)?.exponent ?? 0;
  return {
    kind: x.type,
    amountText: amountToText(x.amountMinor, exp),
    accountId: accId,
    ...(x.type === 'transfer' ? { toAccountId: x.toAccountId } : { categoryId: x.categoryId }),
    dateText: quickDateText('today', now),
    note: x.description ?? '',
    feeText: '',
    idempotencyKey,
  };
}
