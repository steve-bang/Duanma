import { describe, expect, it } from 'vitest';
import {
  accountBalance,
  allBalances,
  applyEdit,
  buildTransferFee,
  DomainError,
  refundableRemaining,
  softDelete,
  validateNewTxn,
  type Account,
  type ExpenseTxn,
  type Category,
  type LedgerCtx,
  type Txn,
} from '../src';
import { acc, cat, cfg, exp, inc, NOW, TODAY, xfer } from './fixtures';

const mkCtx = (
  accounts: Account[],
  txns: Txn[] = [],
  cats: Category[] = [cat('food', 'expense'), cat('salary', 'income')],
): LedgerCtx => ({
  accounts: new Map(accounts.map((a) => [a.id, a])),
  categories: new Map(cats.map((c) => [c.id, c])),
  cfg,
  today: TODAY,
  existing: txns,
  balances: allBalances(accounts, txns),
});
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};

describe('số dư và chuyển khoản', () => {
  it('ví dụ Transfer: A 10tr, B 5tr, chuyển 3tr → A 7tr, B 8tr, tổng không đổi', () => {
    const A = acc('A', 10_000_000),
      B = acc('B', 5_000_000);
    const t = [xfer('t1', 'A', 'B', 3_000_000, '2026-12-01')];
    expect(accountBalance(A, t)).toBe(7_000_000);
    expect(accountBalance(B, t)).toBe(8_000_000);
    const m = allBalances([A, B], t);
    expect((m.get('A') ?? 0) + (m.get('B') ?? 0)).toBe(15_000_000);
  });
  it('thu tăng, chi giảm; xóa mềm hoàn nguyên (TXN-BR-016)', () => {
    const A = acc('A', 1_000);
    const e = exp('e1', 'A', 300, '2026-12-01');
    expect(accountBalance(A, [inc('i1', 'A', 500, '2026-12-01'), e])).toBe(1_200);
    expect(accountBalance(A, [softDelete(e, NOW)])).toBe(1_000);
  });
  it('chuyển khác tiền tệ dùng số nhận thực tế (CUR-BR-006)', () => {
    const V = acc('V', 100_000_000),
      W = acc('W', 0, { currency: 'USD' });
    const t = [xfer('t', 'V', 'W', 25_380_000, '2026-12-01', 100_000)];
    expect(accountBalance(V, t)).toBe(74_620_000);
    expect(accountBalance(W, t)).toBe(100_000);
  });
  it('tái tính số dư từ lịch sử cho kết quả như nhau (GBR-010)', () => {
    const A = acc('A', 0),
      B = acc('B', 0);
    const t = [
      inc('i', 'A', 1000, '2026-12-01'),
      xfer('x', 'A', 'B', 400, '2026-12-02'),
      exp('e', 'B', 100, '2026-12-03'),
    ];
    const m = allBalances([A, B], t);
    expect(m.get('A')).toBe(accountBalance(A, t));
    expect(m.get('B')).toBe(accountBalance(B, t));
  });
});

describe('kiểm tra giao dịch mới', () => {
  const A = acc('A', 1_000),
    B = acc('B', 0);
  it('số tiền 0/âm bị từ chối; tài khoản lưu trữ/không tồn tại', () => {
    const ctx = mkCtx([A, acc('Z', 0, { archived: true })]);
    expect(code(() => validateNewTxn(exp('x', 'A', 0, TODAY), ctx))).toBe('amount_zero');
    expect(code(() => validateNewTxn(exp('x', 'Z', 5, TODAY), ctx))).toBe('account_archived');
    expect(code(() => validateNewTxn(exp('x', 'Q', 5, TODAY), ctx))).toBe('account_missing');
  });
  it('danh mục sai loại; ngày tương lai (TXN-BR-024); giao dịch quá khứ được phép', () => {
    const ctx = mkCtx([A]);
    expect(code(() => validateNewTxn(exp('x', 'A', 5, TODAY, 'salary'), ctx))).toBe(
      'category_mismatch',
    );
    expect(code(() => validateNewTxn(exp('x', 'A', 5, '2026-12-05'), ctx))).toBe('future_date');
    expect(code(() => validateNewTxn(exp('x', 'A', 5, '2026-10-01'), ctx))).toBeUndefined();
  });
  it('chặn chi/chuyển vượt số dư khi tài khoản không cho âm; cho phép khi bật allowNegative', () => {
    expect(code(() => validateNewTxn(exp('x', 'A', 1_001, TODAY), mkCtx([A])))).toBe(
      'insufficient_balance',
    );
    expect(
      code(() =>
        validateNewTxn(
          exp('x', 'A', 1_001, TODAY),
          mkCtx([acc('A', 1_000, { allowNegative: true })]),
        ),
      ),
    ).toBeUndefined();
    expect(code(() => validateNewTxn(xfer('t', 'A', 'B', 2_000, TODAY), mkCtx([A, B])))).toBe(
      'insufficient_balance',
    );
  });
  it('chuyển cho chính nó bị từ chối; khác tiền tệ thiếu số nhận bị từ chối', () => {
    expect(code(() => validateNewTxn(xfer('t', 'A', 'A', 10, TODAY), mkCtx([A])))).toBe(
      'transfer_same_account',
    );
    const W = acc('W', 0, { currency: 'USD' });
    expect(code(() => validateNewTxn(xfer('t', 'A', 'W', 10, TODAY), mkCtx([A, W])))).toBe(
      'currency_mismatch',
    );
  });
  it('điều chỉnh số dư cần lý do và khác 0 (ACC-BR-011)', () => {
    const ctx = mkCtx([A]);
    const base = {
      id: 'a',
      type: 'adjustment' as const,
      userId: 'u1',
      accountId: 'A',
      date: TODAY,
      version: 1,
      createdAt: NOW,
      updatedAt: NOW,
    };
    expect(code(() => validateNewTxn({ ...base, deltaMinor: 0, reason: 'x' }, ctx))).toBe(
      'invalid_input',
    );
    expect(code(() => validateNewTxn({ ...base, deltaMinor: 10, reason: ' ' }, ctx))).toBe(
      'invalid_input',
    );
    expect(
      code(() => validateNewTxn({ ...base, deltaMinor: 10, reason: 'đối soát' }, ctx)),
    ).toBeUndefined();
  });
});

describe('hoàn tiền', () => {
  const A = acc('A', 10_000);
  const orig = exp('e1', 'A', 1_000, '2026-12-01');
  const refund = (id: string, amountMinor: number, extra: object = {}): Txn => ({
    id,
    type: 'refund',
    userId: 'u1',
    accountId: 'A',
    amountMinor,
    refundOfId: 'e1',
    date: TODAY,
    version: 1,
    createdAt: NOW,
    updatedAt: NOW,
    ...extra,
  });
  it('hoàn một phần rồi nhiều lần, tổng không vượt gốc (TXN-EC-013/014)', () => {
    const t1 = refund('r1', 400);
    expect(refundableRemaining(orig, [orig, t1])).toBe(600);
    expect(code(() => validateNewTxn(refund('r2', 700), mkCtx([A], [orig, t1])))).toBe(
      'refund_exceeds',
    );
    expect(code(() => validateNewTxn(refund('r2', 600), mkCtx([A], [orig, t1])))).toBeUndefined();
  });
  it('hoàn không liên kết phải có danh mục (TXN-BR-025); hoàn tăng số dư tài khoản nhận', () => {
    const noLink = { ...refund('r', 100), refundOfId: undefined } as Txn;
    expect(code(() => validateNewTxn(noLink, mkCtx([A], [orig])))).toBe('refund_needs_category');
    expect(accountBalance(A, [orig, refund('r1', 400)])).toBe(10_000 - 1_000 + 400);
  });
});

describe('sửa, xóa, phí, khóa lạc quan', () => {
  it('phí chuyển tiền là Expense riêng (TXN-BR-014)', () => {
    const t = xfer('t', 'A', 'B', 100, TODAY) as Extract<Txn, { type: 'transfer' }>;
    const fee = buildTransferFee(t, 5, 'fee', 'f1');
    expect(fee).toMatchObject({
      type: 'expense',
      accountId: 'A',
      amountMinor: 5,
      categoryId: 'fee',
    });
    expect(buildTransferFee(t, 0, 'fee', 'f2')).toBeNull();
  });
  it('sửa với version sai bị từ chối; đúng thì tăng version (TXN-EC-018)', () => {
    const e = exp('e', 'A', 10, TODAY) as ExpenseTxn;
    expect(code(() => applyEdit(e, { amountMinor: 20 }, 99, NOW))).toBe('version_conflict');
    expect(applyEdit(e, { amountMinor: 20 }, 1, NOW)).toMatchObject({
      amountMinor: 20,
      version: 2,
    });
  });
});
