import { describe, expect, it } from 'vitest';
import { budgetProgress, DomainError } from '@pfm/domain';
import { PlanService, Repos } from '../src';
import { cfg, newId, setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};
const env = () => {
  const s = setup();
  return { ...s, plan: new PlanService(s.repos, cfg, s.clk, newId) };
};

describe('ngân sách', () => {
  it('tạo, tính tiến độ theo danh mục, cảnh báo ngưỡng, sửa, xóa mềm', () => {
    const { ledger, repos, plan } = env();
    const a = ledger.createAccount({
      name: 'Ví',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 10_000_000,
    });
    const food = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    ledger.createTxn({
      type: 'expense',
      accountId: a.id,
      categoryId: food.id,
      amountMinor: 850_000,
      date: '2026-12-02',
    });
    const { budget } = plan.saveBudget({
      month: '2026-12',
      amountMinor: 1_000_000,
      scope: [food.id],
    });
    const ctx = {
      accounts: new Map(repos.listAccounts().map((x) => [x.id, x])),
      rates: [],
      today: '2026-12-04',
      cfg,
    };
    const p = budgetProgress(repos.listBudgets()[0]!, repos.listTxns(), ctx, cfg);
    expect(p).toMatchObject({ actualMinor: 850_000, remainingMinor: 150_000, crossed: [0.8] });
    plan.saveBudget({ id: budget.id, month: '2026-12', amountMinor: 800_000, scope: [food.id] });
    expect(repos.listBudgets()).toHaveLength(1);
    expect(repos.listBudgets()[0]!.amountMinor).toBe(800_000);
    plan.deleteBudget(budget.id);
    expect(repos.listBudgets()).toHaveLength(0);
    expect(code(() => plan.deleteBudget(budget.id))).toBe('invalid_input');
  });
  it('luật: số tiền, tháng, danh mục, trùng ngân sách tổng, cảnh báo trùng danh mục', () => {
    const { ledger, plan } = env();
    const food = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const salary = ledger.createCategory({ name: 'Lương', type: 'income' });
    expect(code(() => plan.saveBudget({ month: '2026-12', amountMinor: 0, scope: 'total' }))).toBe(
      'amount_zero',
    );
    expect(code(() => plan.saveBudget({ month: '2026-13', amountMinor: 1, scope: 'total' }))).toBe(
      'invalid_input',
    );
    expect(code(() => plan.saveBudget({ month: '2026-12', amountMinor: 1, scope: [] }))).toBe(
      'category_missing',
    );
    expect(
      code(() => plan.saveBudget({ month: '2026-12', amountMinor: 1, scope: [salary.id] })),
    ).toBe('category_mismatch');
    plan.saveBudget({ month: '2026-12', amountMinor: 5, scope: 'total' });
    expect(code(() => plan.saveBudget({ month: '2026-12', amountMinor: 6, scope: 'total' }))).toBe(
      'duplicate_budget',
    );
    plan.saveBudget({ month: '2026-12', amountMinor: 5, scope: [food.id] });
    expect(
      plan.saveBudget({ month: '2026-12', amountMinor: 7, scope: [food.id] }).overlaps,
    ).toEqual([food.id]);
    expect(
      code(() =>
        plan.saveBudget({ id: 'khong-co', month: '2026-12', amountMinor: 1, scope: 'total' }),
      ),
    ).toBe('invalid_input');
  });
});

describe('mục tiêu', () => {
  it('tạo (mốc từ cấu hình), đóng góp không đổi số dư, hoàn thành, tạm dừng chặn đóng góp', () => {
    const { ledger, repos, plan } = env();
    const a = ledger.createAccount({
      name: 'Ví',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 1_000_000,
    });
    const g = plan.createGoal({ name: 'Mua xe', targetMinor: 1_000_000 });
    expect(g.milestonesPct).toEqual(cfg.goalMilestonesPct);
    plan.contribute(g.id, 400_000);
    expect(ledger.balances().get(a.id)).toBe(1_000_000); // GBR-012
    plan.setGoalStatus(g.id, 'pause');
    expect(code(() => plan.contribute(g.id, 1))).toBe('goal_paused');
    plan.setGoalStatus(g.id, 'resume');
    expect(plan.contribute(g.id, 600_000).status).toBe('completed');
    expect(repos.listGoals()[0]!.currentMinor).toBe(1_000_000);
    expect(repos.listContributions()).toHaveLength(2);
  });
  it('luật: tên, mục tiêu > 0, ngày mục tiêu quá khứ, đóng góp ngày tương lai, lưu trữ/khôi phục', () => {
    const { plan } = env();
    expect(code(() => plan.createGoal({ name: ' ', targetMinor: 1 }))).toBe('invalid_input');
    expect(code(() => plan.createGoal({ name: 'x', targetMinor: 0 }))).toBe('amount_zero');
    expect(
      code(() => plan.createGoal({ name: 'x', targetMinor: 5, targetDate: '2026-01-01' })),
    ).toBe('target_date_past');
    const g = plan.createGoal({ name: 'x', targetMinor: 5, targetDate: '2027-01-01' });
    expect(code(() => plan.contribute(g.id, 1, '2026-12-31'))).toBe('future_date');
    expect(code(() => plan.contribute(g.id, 0))).toBe('amount_zero');
    expect(plan.setGoalStatus(g.id, 'archive').status).toBe('archived');
    expect(code(() => plan.contribute(g.id, 1))).toBe('goal_archived');
    expect(plan.setGoalStatus(g.id, 'restore').status).toBe('active');
    expect(code(() => plan.setGoalStatus(g.id, 'resume'))).toBe('invalid_input');
  });
  it('không truy cập chéo người dùng', () => {
    const s = setup();
    const other = new PlanService(s.repos, cfg, s.clk, newId);
    const g = other.createGoal({ name: 'x', targetMinor: 5 });
    const p2 = new PlanService(new Repos(s.db, 'u2'), cfg, s.clk, newId); // cùng DB, người dùng khác
    expect(code(() => p2.contribute(g.id, 1))).toBe('invalid_input');
  });
});

describe('hủy đóng góp mục tiêu', () => {
  it('giảm tiến độ, giữ lịch sử, Completed quay lại Active, không hủy hai lần, không động vào mục tiêu lưu trữ', () => {
    const { plan, repos, db } = env();
    const g = plan.createGoal({ name: 'Mua xe', targetMinor: 1000 });
    plan.contribute(g.id, 600, '2026-12-01');
    plan.contribute(g.id, 500, '2026-12-02'); // 1100 → Completed
    const [c1, c2] = repos.listContributions();
    expect(repos.listGoals()[0]!.status).toBe('completed');
    const after = plan.voidContribution(c2!.id!);
    expect(after).toMatchObject({ currentMinor: 600, status: 'active' });
    expect(repos.listContributions().map((c) => c.amountMinor)).toEqual([600]);
    expect(db.all('SELECT 1 FROM goal_contributions')).toHaveLength(2); // không xóa cứng
    expect(code(() => plan.voidContribution(c2!.id!))).toBe('invalid_input');
    expect(code(() => plan.voidContribution('khong-co'))).toBe('invalid_input');
    plan.setGoalStatus(g.id, 'archive');
    expect(code(() => plan.voidContribution(c1!.id!))).toBe('invalid_input');
  });
  it('người dùng khác không hủy được đóng góp của mình', () => {
    const { plan, repos, db } = env();
    const g = plan.createGoal({ name: 'Du lịch', targetMinor: 1000 });
    plan.contribute(g.id, 100);
    const id = repos.listContributions()[0]!.id!;
    const other = new PlanService(new Repos(db, 'u2'), cfg, env().clk, newId);
    expect(code(() => other.voidContribution(id))).toBe('invalid_input');
  });
});
