import { describe, expect, it } from 'vitest';
import { budgetProgress } from '@pfm/domain';
import { PlanService } from '../src';
import { cfg, newId, setup } from './helpers';

function env() {
  const s = setup();
  const plan = new PlanService(
    s.repos,
    cfg,
    { now: () => new Date('2026-12-04T03:00:00Z'), today: () => '2026-12-04' },
    newId,
  );
  const a = s.ledger.createAccount({
    name: 'Ví',
    kind: 'cash',
    currency: 'VND',
    openingMinor: 10_000_000,
  });
  const food = s.ledger.createCategory({ name: 'Ăn', type: 'expense' });
  const car = s.ledger.createCategory({ name: 'Xe', type: 'expense' });
  return { ...s, plan, a, food, car };
}

describe('ngân sách (D-63)', () => {
  it('sửa ngân sách vẫn được khi một danh mục trong phạm vi đã bị lưu trữ; thêm danh mục lưu trữ mới thì không', () => {
    const e = env();
    const { budget } = e.plan.saveBudget({
      month: '2026-12',
      amountMinor: 1_000_000,
      scope: [e.food.id, e.car.id],
    });
    e.ledger.editCategory(e.car.id, { archived: true });
    const out = e.plan.saveBudget({
      id: budget.id,
      month: '2026-12',
      amountMinor: 2_000_000,
      scope: [e.food.id, e.car.id],
    });
    expect(out.budget.amountMinor).toBe(2_000_000);
    expect(() =>
      e.plan.saveBudget({ month: '2026-12', amountMinor: 1, scope: [e.car.id] }),
    ).toThrow(/category_mismatch/);
  });
  it('sao chép ngân sách tháng trước: giữ hạn mức, bỏ danh mục lưu trữ, không trùng ngân sách tổng', () => {
    const e = env();
    e.plan.saveBudget({ month: '2026-11', amountMinor: 5_000_000, scope: 'total' });
    e.plan.saveBudget({ month: '2026-11', amountMinor: 1_000_000, scope: [e.food.id, e.car.id] });
    e.plan.saveBudget({ month: '2026-11', amountMinor: 300_000, scope: [e.car.id] });
    e.ledger.editCategory(e.car.id, { archived: true });
    expect(e.plan.copyBudgets('2026-11', '2026-12')).toBe(2);
    const dec = e.repos.listBudgets().filter((b) => b.month === '2026-12');
    expect(dec.map((b) => b.scope).sort()).toEqual([[e.food.id], 'total'].sort());
    expect(e.plan.copyBudgets('2026-11', '2026-12')).toBe(0); // chạy lại không tạo trùng
    expect(
      e.repos.listBudgets().filter((b) => b.month === '2026-12' && b.scope === 'total'),
    ).toHaveLength(1);
    expect(() => e.plan.copyBudgets('2026-12', '2026-12')).toThrow();
  });
  it('chi ngoại tệ thiếu tỷ giá: số liệu có ghi chú thay vì bỏ qua im lặng', () => {
    const e = env();
    const usd = e.ledger.createAccount({
      name: 'USD',
      kind: 'cash',
      currency: 'USD',
      openingMinor: 100_000,
    });
    e.ledger.createTxn({
      type: 'expense',
      accountId: usd.id,
      categoryId: e.food.id,
      amountMinor: 1_000,
      date: '2026-12-02',
    } as never);
    const b = { id: 'b', month: '2026-12', amountMinor: 1_000_000, scope: 'total' as const };
    const ctx = {
      accounts: new Map(e.repos.listAccounts().map((x) => [x.id, x])),
      rates: [],
      today: '2026-12-04',
      cfg,
    };
    const p = budgetProgress(b, e.repos.listTxns(), ctx, cfg);
    expect(p.actualMinor).toBe(0);
    expect(p.fxNotes).toEqual([{ currency: 'USD', reason: 'missing_rate' }]);
    const cat = budgetProgress({ ...b, scope: [e.food.id] }, e.repos.listTxns(), ctx, cfg);
    expect(cat.fxNotes).toHaveLength(1);
  });
});
