import { describe, expect, it } from 'vitest';
import { WealthService } from '../src';
import { cfg, newId, setup } from './helpers';

function env() {
  const s = setup();
  const w = new WealthService(s.repos, cfg, s.clk, newId);
  const acc = s.ledger.createAccount({
    name: 'A',
    kind: 'bank',
    currency: 'VND',
    openingMinor: 10_000_000,
  });
  const interestCat = s.ledger.createCategory({ name: 'Lãi', type: 'expense' });
  const l = w.createLiability({
    name: 'Vay xe',
    type: 'car_loan',
    outstandingMinor: 5_000_000,
    currency: 'VND',
    annualRatePct: 9,
  });
  return { ...s, w, acc, interestCat, l };
}
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

describe('trả nợ (D-64)', () => {
  it('xóa khoản trả thì dư nợ cộng lại VÀ tiền lãi đi kèm cũng bị xóa; khôi phục thì cả hai quay lại', () => {
    const e = env();
    e.ledger.repayDebt(e.l.id, e.acc.id, 1_000_000, {
      amountMinor: 50_000,
      categoryId: e.interestCat.id,
    });
    const rep = e.repos.listTxns().find((t) => t.type === 'debt_repayment')!;
    expect(e.ledger.feesOf(rep.id)).toHaveLength(1);
    expect(e.ledger.balances().get(e.acc.id)).toBe(8_950_000);
    e.ledger.deleteTxn(rep.id, rep.version);
    expect(e.repos.getLiability(e.l.id)!.outstandingMinor).toBe(5_000_000);
    expect(e.ledger.balances().get(e.acc.id)).toBe(10_000_000); // lãi không còn mồ côi
    e.ledger.restoreTxn(rep.id);
    expect(e.repos.getLiability(e.l.id)!.outstandingMinor).toBe(4_000_000);
    expect(e.ledger.balances().get(e.acc.id)).toBe(8_950_000);
  });
  it('tất toán rồi xóa khoản trả cuối: mở lại khoản nợ', () => {
    const e = env();
    e.ledger.repayDebt(e.l.id, e.acc.id, 5_000_000);
    expect(e.repos.getLiability(e.l.id)!.status).toBe('settled');
    const rep = e.repos.listTxns().find((t) => t.type === 'debt_repayment')!;
    e.ledger.deleteTxn(rep.id, rep.version);
    expect(e.repos.getLiability(e.l.id)).toMatchObject({
      status: 'active',
      outstandingMinor: 5_000_000,
    });
  });
  it('khôi phục khoản trả vượt dư nợ hiện tại báo mã riêng; không sửa được số tiền khoản trả', () => {
    const e = env();
    e.ledger.repayDebt(e.l.id, e.acc.id, 3_000_000);
    const rep = e.repos.listTxns().find((t) => t.type === 'debt_repayment')!;
    e.ledger.deleteTxn(rep.id, rep.version);
    e.w.adjustOutstanding(e.l.id, 1_000_000, 'Theo sao kê');
    expect(code(() => e.ledger.restoreTxn(rep.id))).toBe('repayment_exceeds_debt');
    const rep2 =
      e.ledger.repayDebt(e.l.id, e.acc.id, 500_000) &&
      e.repos.listTxns().find((t) => t.type === 'debt_repayment')!;
    expect(code(() => e.ledger.editTxn(rep2.id, { amountMinor: 1 }, rep2.version))).toBe(
      'invalid_input',
    );
  });
});
