import { describe, expect, it } from 'vitest';
import { cfg, setup } from '../../data/test/helpers';
import { buildFilteredReport, defaultFilter } from '../src/logic/periodReport';

const TODAY = '2026-12-04';
const mk = () => {
  const s = setup();
  const L = s.ledger;
  const bank = L.createAccount({ name: 'Bank', kind: 'bank', currency: 'VND', openingMinor: 10_000_000 });
  const cash = L.createAccount({ name: 'Cash', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
  const inc = L.createCategory({ name: 'Lương', type: 'income' });
  const food = L.createCategory({ name: 'Ăn', type: 'expense' });
  const shop = L.createCategory({ name: 'Mua sắm', type: 'expense' });
  return { s, L, bank, cash, inc, food, shop };
};
const report = (s: ReturnType<typeof mk>['s'], accountId?: string) =>
  buildFilteredReport(
    s.repos.listAccounts(),
    s.repos.listTxns(),
    s.repos.listRates(),
    { ...defaultFilter('2026-12'), accountId },
    TODAY,
    cfg,
  );

describe('báo cáo khớp số dư', () => {
  it('đầu kỳ + dòng tiền ròng + khác = cuối kỳ (điều chỉnh, chuyển sang tài khoản đã lưu trữ)', () => {
    const { s, L, bank, cash, inc, food } = mk();
    L.createTxn({ type: 'income', accountId: bank.id, categoryId: inc.id, amountMinor: 5_000_000, date: '2026-11-20' });
    L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 300_000, date: '2026-12-02' });
    L.createTxn({ type: 'adjustment', accountId: bank.id, deltaMinor: 70_000, reason: 'lệch', date: '2026-12-03' } as never);
    L.createTxn({ type: 'transfer', fromAccountId: bank.id, toAccountId: cash.id, amountMinor: 400_000, date: '2026-12-03' });
    L.setAccountArchived(cash.id, true);
    const r = report(s);
    expect(r.netMinor).toBe(-300_000);
    expect(r.endBalanceMinor).toBe(10_000_000 + 5_000_000 - 300_000 + 70_000 - 400_000);
    expect(r.startBalanceMinor).toBe(15_000_000);
    expect(r.startBalanceMinor + r.netMinor + r.otherMinor).toBe(r.endBalanceMinor);
    expect(r.otherMinor).toBe(70_000 - 400_000);
  });
  it('lọc một tài khoản vẫn khớp', () => {
    const { s, L, bank, cash, food } = mk();
    L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 100_000, date: '2026-12-02' });
    L.createTxn({ type: 'transfer', fromAccountId: bank.id, toAccountId: cash.id, amountMinor: 400_000, date: '2026-12-03' });
    const r = report(s, cash.id);
    expect(r.startBalanceMinor + r.netMinor + r.otherMinor).toBe(r.endBalanceMinor);
    expect(r.otherMinor).toBe(400_000);
  });
  it('hoàn tiền kỳ sau vượt chi của danh mục: tổng danh mục − phần vượt = tổng chi', () => {
    const { s, L, bank, food, shop } = mk();
    const e = L.createTxn({ type: 'expense', accountId: bank.id, categoryId: shop.id, amountMinor: 200_000, date: '2026-11-10' });
    L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 80_000, date: '2026-12-01' });
    L.createTxn({ type: 'refund', accountId: bank.id, refundOfId: e.id, amountMinor: 150_000, date: '2026-12-02' } as never);
    const r = report(s);
    expect(r.expenseMinor).toBe(80_000 - 150_000);
    expect(r.refundSurplusMinor).toBe(150_000);
    expect(r.categories.reduce((a, c) => a + c.minor, 0) - r.refundSurplusMinor).toBe(r.expenseMinor);
  });
  it('xóa khoản chi thì khoản hoàn liên kết cũng biến khỏi báo cáo và số dư; khôi phục đưa về như cũ', () => {
    const { s, L, bank, shop } = mk();
    const e = L.createTxn({ type: 'expense', accountId: bank.id, categoryId: shop.id, amountMinor: 200_000, date: '2026-12-01' });
    L.createTxn({ type: 'refund', accountId: bank.id, refundOfId: e.id, amountMinor: 50_000, date: '2026-12-02' } as never);
    const before = report(s);
    expect(before.expenseMinor).toBe(150_000);
    L.deleteTxn(e.id, e.version);
    const gone = report(s);
    expect(gone.expenseMinor).toBe(0);
    expect(gone.endBalanceMinor).toBe(10_000_000 + 1_000_000);
    expect(s.repos.listTxns().filter((t) => t.type === 'refund')).toHaveLength(0);
    L.restoreTxn(e.id);
    const back = report(s);
    expect(back.expenseMinor).toBe(150_000);
    expect(back.endBalanceMinor).toBe(before.endBalanceMinor);
  });
  it('khoản hoàn đã tự xóa trước đó không bị khôi phục theo khoản chi', () => {
    const { s, L, bank, shop } = mk();
    const e = L.createTxn({ type: 'expense', accountId: bank.id, categoryId: shop.id, amountMinor: 200_000, date: '2026-12-01' });
    const rf = L.createTxn({ type: 'refund', accountId: bank.id, refundOfId: e.id, amountMinor: 50_000, date: '2026-12-02' } as never);
    L.deleteTxn(rf.id, rf.version);
    s.clk.set('2026-12-04T05:00:00.000Z');
    const cur = s.repos.getTxn(e.id)!;
    L.deleteTxn(e.id, cur.version);
    L.restoreTxn(e.id);
    expect(report(s).expenseMinor).toBe(200_000);
  });
});
