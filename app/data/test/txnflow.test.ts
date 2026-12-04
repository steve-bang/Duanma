import { describe, expect, it } from 'vitest';
import { setup } from './helpers';

describe('luồng giao dịch (phí chuyển tiền, cảnh báo sửa)', () => {
  function seed() {
    const s = setup();
    const a = s.ledger.createAccount({
      name: 'A',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 1_000_000,
    });
    const b = s.ledger.createAccount({ name: 'B', kind: 'cash', currency: 'VND', openingMinor: 0 });
    const exp = s.ledger.createCategory({ name: 'Phí', type: 'expense' });
    const inc = s.ledger.createCategory({ name: 'Lương', type: 'income' });
    return { ...s, a, b, exp, inc };
  }
  it('phí chuyển tiền gắn với giao dịch chuyển; xóa và khôi phục đi cùng nhau', () => {
    const s = seed();
    const tr = s.ledger.createTxn(
      {
        type: 'transfer',
        fromAccountId: s.a.id,
        toAccountId: s.b.id,
        amountMinor: 100_000,
        date: '2026-01-02',
      } as never,
      { amountMinor: 1_000, categoryId: s.exp.id, description: 'Phí' },
    );
    const fees = s.ledger.feesOf(tr.id);
    expect(fees).toHaveLength(1);
    expect(fees[0]?.feeOfId).toBe(tr.id);
    expect(s.ledger.balances().get(s.a.id)).toBe(899_000);
    s.ledger.deleteTxn(tr.id, tr.version);
    expect(s.ledger.feesOf(tr.id)).toHaveLength(0);
    expect(s.ledger.balances().get(s.a.id)).toBe(1_000_000);
    s.ledger.restoreTxn(tr.id);
    expect(s.ledger.feesOf(tr.id)).toHaveLength(1);
    expect(s.ledger.balances().get(s.a.id)).toBe(899_000);
  });
  it('đổi ngày giao dịch chuyển thì phí đổi theo', () => {
    const s = seed();
    const tr = s.ledger.createTxn(
      {
        type: 'transfer',
        fromAccountId: s.a.id,
        toAccountId: s.b.id,
        amountMinor: 100_000,
        date: '2026-01-02',
      } as never,
      { amountMinor: 1_000, categoryId: s.exp.id },
    );
    s.ledger.editTxn(tr.id, { date: '2026-01-03' }, tr.version);
    expect(s.ledger.feesOf(tr.id)[0]?.date).toBe('2026-01-03');
  });
  it('negativeAfterEdit cảnh báo khi giảm khoản thu đã được tiêu', () => {
    const s = seed();
    const inc = s.ledger.createTxn({
      type: 'income',
      accountId: s.b.id,
      categoryId: s.inc.id,
      amountMinor: 500_000,
      date: '2026-01-01',
    } as never);
    s.ledger.createTxn({
      type: 'expense',
      accountId: s.b.id,
      categoryId: s.exp.id,
      amountMinor: 400_000,
      date: '2026-01-02',
    } as never);
    expect(s.ledger.negativeAfterEdit(inc.id, { amountMinor: 450_000 })).toEqual([]);
    expect(s.ledger.negativeAfterEdit(inc.id, { amountMinor: 100_000 })).toEqual([s.b.id]);
  });
  it('danh mục mới + giao dịch trong một transaction: lưu lỗi thì không để lại danh mục', () => {
    const s = seed();
    expect(() =>
      s.repos.atomic(() => {
        const c = s.ledger.createCategory({ name: 'Cà phê', type: 'expense' });
        s.ledger.createTxn({
          type: 'expense',
          accountId: s.b.id,
          categoryId: c.id,
          amountMinor: 50_000,
          date: '2026-01-02',
        } as never); // B có 0 → thiếu số dư
      }),
    ).toThrow();
    expect(s.repos.listCategories().some((c) => c.name === 'Cà phê')).toBe(false);
  });
  it('đổi tài khoản của khoản chi: kiểm tra số dư tài khoản mới, tính lại số dư cả hai', () => {
    const s = seed();
    const e = s.ledger.createTxn({
      type: 'expense',
      accountId: s.a.id,
      categoryId: s.exp.id,
      amountMinor: 100_000,
      date: '2026-01-02',
    } as never);
    expect(() => s.ledger.editTxn(e.id, { accountId: s.b.id }, e.version)).toThrow(
      /insufficient_balance/,
    );
    s.ledger.createTxn({
      type: 'income',
      accountId: s.b.id,
      categoryId: s.inc.id,
      amountMinor: 200_000,
      date: '2026-01-02',
    } as never);
    s.ledger.editTxn(e.id, { accountId: s.b.id }, e.version);
    expect(s.ledger.balances().get(s.a.id)).toBe(1_000_000);
    expect(s.ledger.balances().get(s.b.id)).toBe(100_000);
  });
});
