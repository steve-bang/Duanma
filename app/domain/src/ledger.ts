/**
 * Mục đích: số dư tài khoản và kiểm tra/ghi giao dịch (thu, chi, chuyển, hoàn tiền, điều chỉnh, trả nợ gốc).
 * Quy tắc liên quan: GBR-005/009/010/011, ACC-BR-006/009/011/014, TXN-BR-001..026, TXN-EC-001..020.
 * Phụ thuộc: ./money, ./types, ./errors, ./dates, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import type { ISODate } from './dates';
import { DomainError } from './errors';
import { assertAmount } from './money';
import type { Account, Category, ID, Txn } from './types';

export interface LedgerCtx {
  accounts: Map<ID, Account>;
  categories: Map<ID, Category>;
  cfg: AppConfig;
  today: ISODate;
  /** Số dư hiện tại theo tài khoản, dùng kiểm tra chặn âm. */
  balances?: Map<ID, number>;
  /** Các giao dịch hiện có (để tính giới hạn hoàn tiền). */
  existing?: Txn[];
  /**
   * Mã tài khoản/danh mục đã lưu trữ nhưng vẫn được giữ nguyên trên giao dịch đang sửa hoặc khôi phục:
   * lưu trữ chỉ chặn việc CHỌN chúng cho giao dịch mới, không chặn sửa mô tả/số tiền của giao dịch cũ.
   */
  keepArchived?: Set<ID>;
}

/** Ảnh hưởng của một giao dịch lên số dư một tài khoản (đơn vị nhỏ nhất, có dấu). */
export function effectOn(t: Txn, accountId: ID): number {
  if (t.deletedAt) return 0;
  switch (t.type) {
    case 'expense':
    case 'debt_repayment':
      return t.accountId === accountId ? -t.amountMinor : 0;
    case 'income':
    case 'refund':
      return t.accountId === accountId ? t.amountMinor : 0;
    case 'adjustment':
      return t.accountId === accountId ? t.deltaMinor : 0;
    case 'transfer': {
      let d = 0;
      if (t.fromAccountId === accountId) d -= t.amountMinor;
      if (t.toAccountId === accountId) d += t.toAmountMinor ?? t.amountMinor;
      return d;
    }
  }
}

/** Số dư = số dư ban đầu + biến động hợp lệ; tái tính được từ lịch sử (GBR-010). */
export function accountBalance(account: Account, txns: Txn[]): number {
  return txns.reduce((s, t) => s + effectOn(t, account.id), account.openingMinor);
}

/** Số dư của mọi tài khoản trong một lần duyệt. */
export function allBalances(accounts: Account[], txns: Txn[]): Map<ID, number> {
  const m = new Map<ID, number>(accounts.map((a) => [a.id, a.openingMinor]));
  for (const t of txns) {
    if (t.deletedAt) continue;
    for (const a of accounts) m.set(a.id, (m.get(a.id) ?? 0) + effectOn(t, a.id));
  }
  return m;
}

function usableAccount(id: ID, ctx: LedgerCtx): Account {
  const a = ctx.accounts.get(id);
  if (!a || a.deletedAt) throw new DomainError('account_missing');
  if (a.archived && !ctx.keepArchived?.has(id)) throw new DomainError('account_archived');
  return a;
}

function checkOutflow(a: Account, outMinor: number, ctx: LedgerCtx): void {
  if (a.allowNegative) return;
  const bal = ctx.balances?.get(a.id);
  if (bal !== undefined && bal - outMinor < 0) throw new DomainError('insufficient_balance');
}

/** Số tiền còn có thể hoàn của giao dịch chi gốc (TXN-EC-014). */
export function refundableRemaining(original: Txn, txns: Txn[]): number {
  if (original.type !== 'expense') return 0;
  const refunded = txns
    .filter((t) => t.type === 'refund' && t.refundOfId === original.id && !t.deletedAt)
    .reduce((s, t) => s + (t.type === 'refund' ? t.amountMinor : 0), 0);
  return original.amountMinor - refunded;
}

/**
 * Kiểm tra một giao dịch mới trước khi ghi. Ném DomainError nếu vi phạm luật.
 * @param t giao dịch đề xuất
 * @param ctx tài khoản, danh mục, cấu hình, ngày hôm nay, số dư
 */
export function validateNewTxn(t: Txn, ctx: LedgerCtx): void {
  if (t.date > ctx.today) throw new DomainError('future_date'); // TXN-BR-024
  switch (t.type) {
    case 'expense':
    case 'income': {
      assertAmount(t.amountMinor, ctx.cfg);
      const a = usableAccount(t.accountId, ctx);
      const c = ctx.categories.get(t.categoryId);
      if (!c) throw new DomainError('category_missing');
      if (c.type !== t.type) throw new DomainError('category_mismatch');
      if (c.archived && !ctx.keepArchived?.has(c.id)) throw new DomainError('category_archived');
      if (t.type === 'expense') checkOutflow(a, t.amountMinor, ctx);
      return;
    }
    case 'transfer': {
      assertAmount(t.amountMinor, ctx.cfg);
      if (t.fromAccountId === t.toAccountId) throw new DomainError('transfer_same_account');
      const from = usableAccount(t.fromAccountId, ctx);
      const to = usableAccount(t.toAccountId, ctx);
      if (from.userId !== to.userId) throw new DomainError('permission_denied');
      if (from.currency !== to.currency) {
        if (t.toAmountMinor === undefined) throw new DomainError('currency_mismatch');
        assertAmount(t.toAmountMinor, ctx.cfg);
      } else if (t.toAmountMinor !== undefined && t.toAmountMinor !== t.amountMinor) {
        throw new DomainError('invalid_input', 'toAmount only for cross-currency');
      }
      checkOutflow(from, t.amountMinor, ctx);
      return;
    }
    case 'refund': {
      assertAmount(t.amountMinor, ctx.cfg);
      usableAccount(t.accountId, ctx);
      if (t.refundOfId) {
        const orig = (ctx.existing ?? []).find((x) => x.id === t.refundOfId && !x.deletedAt);
        if (!orig || orig.type !== 'expense') throw new DomainError('invalid_input', 'refundOf');
        if (t.amountMinor > refundableRemaining(orig, ctx.existing ?? []))
          throw new DomainError('refund_exceeds');
      } else if (!t.categoryId) {
        throw new DomainError('refund_needs_category');
      }
      return;
    }
    case 'adjustment': {
      if (!Number.isInteger(t.deltaMinor) || t.deltaMinor === 0)
        throw new DomainError('invalid_input', 'delta');
      if (!t.reason.trim()) throw new DomainError('invalid_input', 'reason');
      const a = usableAccount(t.accountId, ctx);
      if (t.deltaMinor < 0) checkOutflow(a, -t.deltaMinor, ctx);
      return;
    }
    case 'debt_repayment': {
      assertAmount(t.amountMinor, ctx.cfg);
      const a = usableAccount(t.accountId, ctx);
      checkOutflow(a, t.amountMinor, ctx);
      return;
    }
  }
}

/**
 * Tạo giao dịch phí chuyển tiền thành Expense riêng, gắn `feeOfId` với giao dịch chuyển (TXN-BR-014, TXN-EC-019).
 * @param description mô tả hiển thị (do giao diện cung cấp theo ngôn ngữ; không viết cứng ở domain)
 * @returns giao dịch chi phí, hoặc null nếu phí bằng 0
 */
export function buildTransferFee(
  transfer: Extract<Txn, { type: 'transfer' }>,
  feeMinor: number,
  feeCategoryId: ID,
  newId: ID,
  description?: string,
): Txn | null {
  if (feeMinor === 0) return null;
  return {
    id: newId,
    type: 'expense',
    userId: transfer.userId,
    accountId: transfer.fromAccountId,
    categoryId: feeCategoryId,
    amountMinor: feeMinor,
    date: transfer.date,
    description,
    feeOfId: transfer.id,
    version: 1,
    createdAt: transfer.createdAt,
    updatedAt: transfer.updatedAt,
  };
}

/**
 * Áp dụng sửa đổi lên giao dịch với kiểm tra phiên bản (khóa lạc quan, TXN-EC-018).
 * Giao dịch cũ không bị ghi đè âm thầm: trả về bản mới có version + 1.
 */
export function applyEdit<T extends Txn>(
  existing: T,
  patch: Partial<Omit<T, 'id' | 'type' | 'version' | 'createdAt'>>,
  expectedVersion: number,
  nowIso: string,
): T {
  if (existing.version !== expectedVersion) throw new DomainError('version_conflict');
  return { ...existing, ...patch, version: existing.version + 1, updatedAt: nowIso };
}

/** Xóa mềm: hoàn nguyên ảnh hưởng vì `effectOn` bỏ qua giao dịch đã xóa (TXN-BR-016). */
export function softDelete<T extends Txn>(t: T, nowIso: string): T {
  return { ...t, deletedAt: nowIso, version: t.version + 1, updatedAt: nowIso };
}
