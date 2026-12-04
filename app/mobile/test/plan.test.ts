import { describe, expect, it } from 'vitest';
import { PlanService } from '@pfm/data';
import { cfg, newId, setup } from '../../data/test/helpers';
import { buildBudgetRows, buildGoalRows } from '../src/logic/planVm';
import { validateBudgetForm, validateContribution, validateGoalForm } from '../src/logic/planForm';

describe('biểu mẫu ngân sách/mục tiêu', () => {
  it('ngân sách: số tiền, danh mục', () => {
    expect(validateBudgetForm({ amountText: '1.000.000', total: true, categoryIds: [] }, cfg)).toEqual({ ok: true, amountMinor: 1_000_000, scope: 'total' });
    expect(validateBudgetForm({ amountText: '0', total: false, categoryIds: [] }, cfg)).toEqual({ ok: false, errors: { amount: 'error.amount_zero', category: 'error.category_missing' } });
    expect(validateBudgetForm({ amountText: '5', total: false, categoryIds: ['a'] }, cfg)).toEqual({ ok: true, amountMinor: 5, scope: ['a'] });
  });
  it('mục tiêu: tên, mục tiêu, ngày tùy chọn', () => {
    expect(validateGoalForm({ name: ' Xe ', targetText: '10.000.000', currentText: '', dateText: '' }, cfg)).toEqual({ ok: true, input: { name: 'Xe', targetMinor: 10_000_000, currentMinor: 0, targetDate: undefined } });
    expect(validateGoalForm({ name: 'Xe', targetText: '5', currentText: '1', dateText: '31/12/2027' }, cfg)).toMatchObject({ ok: true, input: { targetDate: '2027-12-31' } });
    expect(validateGoalForm({ name: '', targetText: 'x', currentText: '-1', dateText: '99/9/2027' }, cfg)).toEqual({ ok: false, errors: { name: 'goal.error.name', target: 'error.amount_zero', current: 'error.amount_negative', date: 'error.date_invalid' } });
    expect(validateContribution('0', cfg)).toEqual({ ok: false, error: 'error.amount_zero' });
    expect(validateContribution('50.000', cfg)).toEqual({ ok: true, amountMinor: 50_000 });
  });
});

describe('số liệu ngân sách/mục tiêu', () => {
  it('mức cảnh báo theo ngưỡng cấu hình; tổng đứng đầu; vượt vẫn > 100%', () => {
    const { ledger, repos } = setup();
    const plan = new PlanService(repos, cfg, { now: () => new Date('2026-12-04T03:00:00Z') }, newId);
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 10_000_000 });
    const food = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const car = ledger.createCategory({ name: 'Xe', type: 'expense' });
    ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: food.id, amountMinor: 900_000, date: '2026-12-02' });
    ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: car.id, amountMinor: 1_200_000, date: '2026-12-03' });
    plan.saveBudget({ month: '2026-12', amountMinor: 1_000_000, scope: [food.id] });
    plan.saveBudget({ month: '2026-12', amountMinor: 1_000_000, scope: [car.id] });
    plan.saveBudget({ month: '2026-12', amountMinor: 5_000_000, scope: 'total' });
    plan.saveBudget({ month: '2026-11', amountMinor: 1, scope: 'total' });
    const rows = buildBudgetRows(repos.listBudgets(), '2026-12', repos.listAccounts(), repos.listCategories(), repos.listTxns(), [], '2026-12-04', cfg);
    expect(rows.map((r) => r.budget.scope === 'total' ? 'total' : r.scopeNames?.[0])).toEqual(['total', 'Ăn', 'Xe']);
    expect(rows.map((r) => r.level)).toEqual(['ok', 'warn', 'over']);
    expect(rows[2]!.progress.usageRatio).toBeCloseTo(1.2);
  });
  it('mục tiêu: sắp xếp theo trạng thái, mốc đã đạt, ước tính có giả định', () => {
    const { repos } = setup();
    const plan = new PlanService(repos, cfg, { now: () => new Date('2026-12-04T03:00:00Z') }, newId);
    const a = plan.createGoal({ name: 'A', targetMinor: 1_000_000 });
    const b = plan.createGoal({ name: 'B', targetMinor: 100 });
    plan.contribute(a.id, 300_000, '2026-12-01');
    plan.contribute(b.id, 100);
    plan.setGoalStatus(a.id, 'pause');
    plan.setGoalStatus(a.id, 'resume');
    const c = plan.createGoal({ name: 'C', targetMinor: 1_000_000 });
    plan.setGoalStatus(c.id, 'archive');
    const rows = buildGoalRows(repos.listGoals(), repos.listContributions(), '2026-12-04', cfg);
    expect(rows.map((r) => r.goal.name)).toEqual(['A', 'B', 'C']);
    expect(rows[0]!.milestones).toEqual([{ pct: 25, reached: true }, { pct: 50, reached: false }, { pct: 75, reached: false }, { pct: 100, reached: false }]);
    expect(rows[0]!.projection?.assumption.months).toBe(cfg.goalRateMonths);
    expect(rows[1]!.projection).toBeNull();
    expect(rows[1]!.pct).toBe(100);
  });
});
