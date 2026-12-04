import { describe, expect, it } from 'vitest';
import { DomainError, findRate } from '@pfm/domain';
import { FamilyService } from '../src';
import { cfg, newId, setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};

describe('quản lý tài khoản', () => {
  it('tên không trùng với tài khoản đang dùng (không phân biệt hoa thường); lưu trữ rồi tạo lại tên cũ được, nhưng bỏ lưu trữ thì không trùng', () => {
    const { ledger } = setup();
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 0 });
    expect(
      code(() =>
        ledger.createAccount({ name: ' ví ', kind: 'cash', currency: 'VND', openingMinor: 0 }),
      ),
    ).toBe('duplicate_name');
    ledger.setAccountArchived(a.id, true);
    const b = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 0 });
    expect(code(() => ledger.setAccountArchived(a.id, false))).toBe('duplicate_name');
    expect(code(() => ledger.editAccount(b.id, { name: 'Ví' }))).toBeUndefined();
  });
  it('số dư ban đầu chỉ sửa được khi chưa có giao dịch', () => {
    const { ledger } = setup();
    const a = ledger.createAccount({ name: 'A', kind: 'bank', currency: 'VND', openingMinor: 100 });
    const b = ledger.createAccount({ name: 'B', kind: 'bank', currency: 'VND', openingMinor: 0 });
    expect(ledger.editAccount(a.id, { openingMinor: 500 }).openingMinor).toBe(500);
    expect(ledger.balances().get(a.id)).toBe(500);
    ledger.createTxn({
      type: 'transfer',
      fromAccountId: a.id,
      toAccountId: b.id,
      amountMinor: 50,
      date: '2026-12-01',
    });
    expect(ledger.accountHasTxns(b.id)).toBe(true); // chuyển đến cũng tính
    expect(code(() => ledger.editAccount(a.id, { openingMinor: 900 }))).toBe('invalid_input');
    expect(code(() => ledger.editAccount(b.id, { openingMinor: 900 }))).toBe('invalid_input');
    expect(code(() => ledger.editAccount(a.id, { name: 'A2' }))).toBeUndefined();
  });
  it('tài khoản cho phép âm tạo với số dư âm qua khoản điều chỉnh có lý do; không cho phép âm thì từ chối', () => {
    const { ledger, repos } = setup();
    const card = ledger.createAccount({
      name: 'Thẻ',
      kind: 'bank',
      currency: 'VND',
      openingMinor: -5_000_000,
      allowNegative: true,
      openingReason: 'Dư nợ ban đầu',
    });
    expect(ledger.balances().get(card.id)).toBe(-5_000_000);
    expect(card.openingMinor).toBe(0);
    const adj = repos.listTxns().find((t) => t.type === 'adjustment')!;
    expect(adj).toMatchObject({ deltaMinor: -5_000_000, reason: 'Dư nợ ban đầu' });
    expect(
      code(() =>
        ledger.createAccount({ name: 'X', kind: 'cash', currency: 'VND', openingMinor: -1 }),
      ),
    ).toBe('amount_negative');
    expect(code(() => ledger.editAccount(card.id, { allowNegative: false }))).toBe(
      'insufficient_balance',
    );
    // điều chỉnh về số âm khác trên tài khoản cho phép âm
    expect(ledger.adjustBalance(card.id, -2_000_000, 'trả bớt')).not.toBeNull();
    expect(ledger.balances().get(card.id)).toBe(-2_000_000);
  });
  it('lưu trữ: nêu hệ quả (số dư, định kỳ, chia sẻ) và dừng chia sẻ gia đình; không chia sẻ lại tài khoản đã lưu trữ', () => {
    const s = setup();
    const { ledger, db, repos } = s;
    const fam = new FamilyService(db, 'u1', cfg, s.clk, newId);
    const a = ledger.createAccount({
      name: 'Chung',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 700_000,
    });
    const cat = ledger.createCategory({ name: 'Điện', type: 'expense' });
    s.recurring.createRule({
      name: 'Tiền điện',
      kind: 'expense',
      amountMinor: 1,
      categoryId: cat.id,
      accountId: a.id,
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-12-01',
      mode: 'ask',
    } as never);
    fam.createGroup('Nhà');
    fam.setAccountShared(a.id, true);
    expect(ledger.archiveImpact(a.id)).toEqual({
      balanceMinor: 700_000,
      activeRules: 1,
      shared: true,
    });
    ledger.setAccountArchived(a.id, true);
    expect(fam.view()!.sharedAccounts).toHaveLength(0);
    expect(ledger.archiveImpact(a.id).shared).toBe(false);
    expect(code(() => fam.setAccountShared(a.id, true))).toBe('account_archived');
    expect(repos.listAccounts().find((x) => x.id === a.id)!.archived).toBe(true);
  });

  it('chuyển khoản khác tiền tệ lưu số tiền nhận; sửa số tiền gửi không làm đổi ngầm số tiền nhận; thiếu số tiền nhận bị từ chối', () => {
    const { ledger, repos } = setup();
    const v = ledger.createAccount({
      name: 'VND',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 50_000_000,
    });
    const u = ledger.createAccount({ name: 'USD', kind: 'bank', currency: 'USD', openingMinor: 0 });
    expect(
      code(() =>
        ledger.createTxn({
          type: 'transfer',
          fromAccountId: v.id,
          toAccountId: u.id,
          amountMinor: 2_500_000,
          date: '2026-12-01',
        }),
      ),
    ).toBe('currency_mismatch');
    const t = ledger.createTxn({
      type: 'transfer',
      fromAccountId: v.id,
      toAccountId: u.id,
      amountMinor: 2_500_000,
      toAmountMinor: 10_000,
      date: '2026-12-01',
    });
    expect(ledger.balances().get(v.id)).toBe(47_500_000);
    expect(ledger.balances().get(u.id)).toBe(10_000);
    const e = ledger.editTxn(t.id, { amountMinor: 2_600_000, toAmountMinor: 10_400 }, t.version);
    expect(e).toMatchObject({ amountMinor: 2_600_000, toAmountMinor: 10_400 });
    expect(ledger.balances().get(u.id)).toBe(10_400);
    expect(repos.listTxns()).toHaveLength(1);
  });
  it('nhập lại tỷ giá trong cùng ngày có hiệu lực ngay (bản nhập sau thắng)', () => {
    const { ledger, repos, clk } = setup();
    ledger.setManualRate('USD', '2538');
    ledger.setManualRate('USD', '25380');
    const today = clk.now().toISOString().slice(0, 10);
    expect(findRate(repos.listRates(), 'USD', 'VND', today)?.rate).toBe('25380');
  });
});
