import { describe, expect, it } from 'vitest';
import { PlanService } from '@pfm/data';
import { cfg, newId, setup } from '../../data/test/helpers';
import { budgetOverview, daysLeftInMonth, levelBadgeText, monthSpanLabel } from '../src/logic/budgetVm';
import { buildBudgetRows } from '../src/logic/planVm';

describe('màn Ngân sách (c07)', () => {
  it('tách thẻ tổng và danh sách danh mục; % vượt tính trên hạn mức; kiểu danh mục lấy từ danh mục đầu', () => {
    const { ledger, repos } = setup();
    const plan = new PlanService(repos, cfg, { now: () => new Date('2026-12-04T03:00:00Z') }, newId);
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 20_000_000 });
    const food = ledger.createCategory({ name: 'Ăn', type: 'expense', icon: 'utensils', color: cfg.categoryStyle.colors[0] });
    const car = ledger.createCategory({ name: 'Xe', type: 'expense' });
    ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: food.id, amountMinor: 3_600_000, date: '2026-12-02' });
    ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: car.id, amountMinor: 1_600_000, date: '2026-12-03' });
    plan.saveBudget({ month: '2026-12', amountMinor: 3_000_000, scope: [food.id] });
    plan.saveBudget({ month: '2026-12', amountMinor: 2_000_000, scope: [car.id] });
    plan.saveBudget({ month: '2026-12', amountMinor: 10_000_000, scope: 'total' });
    const rows = buildBudgetRows(repos.listBudgets(), '2026-12', repos.listAccounts(), repos.listCategories(), repos.listTxns(), [], '2026-12-04', cfg);
    const ov = budgetOverview(rows, repos.listCategories(), cfg);
    expect(ov.total?.limitMinor).toBe(10_000_000);
    expect(ov.total?.level).toBe('ok');
    expect(ov.total?.pct).toBe(52);
    expect(ov.items.map((i) => i.title)).toEqual(['Ăn', 'Xe']);
    expect(ov.items[0]).toMatchObject({ level: 'over', pct: 120, overPct: 20, overMinor: 600_000, look: { icon: 'utensils' } });
    expect(ov.items[1]).toMatchObject({ level: 'warn', pct: 80, overPct: 0 });
    expect(ov.items[1]!.look.icon).toBe(cfg.categoryStyle.fallbackIcon);
    expect(ov.count).toBe(3);
  });

  it('không có ngân sách tổng thì total = null', () => {
    expect(budgetOverview([], [], cfg)).toEqual({ total: null, items: [], count: 0 });
  });

  it('nhãn mức: vượt, sắp vượt, đã dùng hết, bình thường', () => {
    expect(levelBadgeText({ level: 'over', pct: 113, overPct: 13 })).toBe('Vượt 13%');
    expect(levelBadgeText({ level: 'warn', pct: 93, overPct: 0 })).toBe('Sắp vượt · 93%');
    expect(levelBadgeText({ level: 'reached', pct: 100, overPct: 0 })).toBe('Đã dùng hết · 100%');
    expect(levelBadgeText({ level: 'ok', pct: 38, overPct: 0 })).toBe('38%');
  });

  it('số ngày còn lại: không tính hôm nay; null khi ngoài tháng; nhãn khoảng ngày', () => {
    expect(daysLeftInMonth('2026-12', '2026-12-04')).toBe(27);
    expect(daysLeftInMonth('2026-12', '2026-12-31')).toBe(0);
    expect(daysLeftInMonth('2026-11', '2026-12-04')).toBeNull();
    expect(daysLeftInMonth('2027-01', '2026-12-04')).toBeNull();
    expect(monthSpanLabel('2026-12')).toBe('01–31/12');
    expect(monthSpanLabel('2028-02')).toBe('01–29/02');
  });
});
