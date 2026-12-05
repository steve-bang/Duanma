import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import type { Account, RecurringRule, Txn } from '@pfm/domain';
import { buildForecast, defaultOptions } from '../src/logic/forecastVm';

const acc = (id: string, currency = 'VND', allowNegative = false) =>
  ({ id, name: id, currency, allowNegative, archived: false, openingMinor: 1000, kind: 'cash' }) as unknown as Account;
const exp = (id: string, date: string, amountMinor: number, accountId = 'a1') =>
  ({ id, type: 'expense', accountId, categoryId: 'c', amountMinor, date, userId: 'u', version: 1, createdAt: date, updatedAt: date, deletedAt: null }) as unknown as Txn;
const rule = (p: Partial<RecurringRule>): RecurringRule =>
  ({ id: 'r', userId: 'u', name: 'Thuê nhà', kind: 'expense', amountMinor: 600, categoryId: 'c', accountId: 'a1', frequency: 'month', interval: 1, startDate: '2026-12-10', mode: 'ask', status: 'active', processedThrough: null, ...p }) as RecurringRule;
const empty = { budgets: [], categories: [], rates: [] };

describe('dự báo (view model)', () => {
  it('chỉ có khoản định kỳ: số dư giảm đúng ngày, cảnh báo âm cho tài khoản không cho âm', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [], rules: [rule({})] },
      { ...defaultOptions(cfg), avgSpend: false },
      '2026-12-04',
      cfg,
    );
    expect(r.startBalanceMinor).toBe(1000);
    expect(r.points).toHaveLength(30);
    expect(r.assumptions).toEqual(['recurring']);
    expect(r.points.find((p) => p.date === '2026-12-09')!.balanceMinor).toBe(1000);
    expect(r.points.find((p) => p.date === '2026-12-10')!.balanceMinor).toBe(400);
    // Lần 2 vào 10/01 nằm ngoài 30 ngày → vẫn dương
    expect(r.endBalanceMinor).toBe(400);
    expect(r.totalNegativeFrom).toBeUndefined();
    expect(r.weeks.length).toBe(5);
  });
  it('số dư âm: tổng và từng tài khoản', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [], rules: [rule({ amountMinor: 1500 })] },
      { ...defaultOptions(cfg), avgSpend: false },
      '2026-12-04',
      cfg,
    );
    expect(r.totalNegativeFrom).toBe('2026-12-10');
    expect(r.accountWarnings.map((w) => [w.accountId, w.name, w.firstDate])).toEqual([['a1', 'a1', '2026-12-10']]);
  });
  it('thiếu lịch sử thì không dùng chi tiêu trung bình và báo insufficientHistory (FCS-BR-004)', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-12-01', 300)], rules: [] },
      { ...defaultOptions(cfg), recurring: false },
      '2026-12-04',
      cfg,
    );
    expect(r.insufficientHistory).toBe(true);
    expect(r.assumptions).not.toContain('avg_spend');
    expect(r.hasAnySource).toBe(false);
  });
  it('đủ lịch sử: dùng chi tiêu trung bình mỗi ngày', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-10-05', 3000), exp('2', '2026-11-20', 600)], rules: [] },
      { ...defaultOptions(cfg), recurring: false },
      '2026-12-04',
      cfg,
    );
    expect(r.insufficientHistory).toBe(false);
    expect(r.assumptions).toEqual(['avg_spend']);
    expect(r.endBalanceMinor).toBeLessThan(r.startBalanceMinor);
  });
  it('loại ngoại tệ khỏi tổng và đếm số tài khoản bị loại', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1'), acc('u1', 'USD')], txns: [], rules: [] },
      defaultOptions(cfg),
      '2026-12-04',
      cfg,
    );
    expect(r.foreignExcluded).toBe(1);
    expect(r.startBalanceMinor).toBe(1000);
  });
  it('không có tài khoản: không lỗi', () => {
    const r = buildForecast({ ...empty, accounts: [], txns: [], rules: [] }, defaultOptions(cfg), '2026-12-04', cfg);
    expect(r.startBalanceMinor).toBe(0);
    expect(r.points).toHaveLength(30);
  });

  it('chi tiêu trung bình không cộng lại khoản chi đã sinh từ quy tắc định kỳ đang hoạt động (tránh tính hai lần)', () => {
    const base = { ...empty, accounts: [acc('a1')], rules: [rule({ amountMinor: 600, startDate: '2027-01-30' })] };
    const flexible = [exp('1', '2026-10-05', 3000), exp('2', '2026-11-20', 600)];
    const generated = { ...exp('3', '2026-11-10', 6000), recurringRuleId: 'r' } as unknown as Txn;
    const withGen = buildForecast({ ...base, txns: [...flexible, generated] }, defaultOptions(cfg), '2026-12-04', cfg);
    const without = buildForecast({ ...base, txns: flexible }, defaultOptions(cfg), '2026-12-04', cfg);
    const change = (f: typeof withGen) => f.endBalanceMinor - f.startBalanceMinor; // khoản đã sinh làm đổi cả số dư đầu
    expect(change(withGen)).toBe(change(without));
    // Quy tắc đã tạm dừng thì không còn được dự báo riêng, nên khoản đã sinh vẫn tính vào trung bình.
    const paused = buildForecast(
      { ...base, rules: [rule({ status: 'paused' })], txns: [...flexible, generated] },
      defaultOptions(cfg),
      '2026-12-04',
      cfg,
    );
    expect(change(paused)).toBeLessThan(change(without));
  });

  it('lần định kỳ đã đến hạn nhưng chờ xác nhận được tính vào ngày đầu dự báo (chưa nằm trong số dư)', () => {
    const occ = (dueDate: string, status: string) =>
      ({ ruleId: 'r', dueDate, status, snapshot: { kind: 'expense', amountMinor: 300, categoryId: 'c', accountId: 'a1', name: 'x' } }) as never;
    const input = { ...empty, accounts: [acc('a1')], txns: [], rules: [], occurrences: [occ('2026-12-04', 'pending'), occ('2026-12-01', 'skipped'), occ('2026-11-01', 'recorded')] };
    const r = buildForecast(input, { ...defaultOptions(cfg), avgSpend: false }, '2026-12-04', cfg);
    expect(r.points[0]!.date).toBe('2026-12-05');
    expect(r.points[0]!.balanceMinor).toBe(700);
    expect(r.endBalanceMinor).toBe(700);
    // Tắt nguồn định kỳ thì không tính.
    expect(buildForecast(input, { ...defaultOptions(cfg), recurring: false, avgSpend: false }, '2026-12-04', cfg).endBalanceMinor).toBe(1000);
  });
});

describe('dự báo: thu/chi, chi tiết tuần, lịch sử', () => {
  const today = '2026-12-04';
  it('thu/chi dự kiến, khoản đã biết và chi tiết tuần khớp số dư', () => {
    const rules = [rule({}), rule({ id: 'r2', name: 'Lương', kind: 'income', amountMinor: 2000, startDate: '2026-12-20' })];
    const r = buildForecast({ ...empty, accounts: [acc('a1')], txns: [], rules }, { ...defaultOptions(cfg), avgSpend: false }, today, cfg);
    expect(r.incomeMinor).toBe(2000);
    expect(r.expenseMinor).toBe(600);
    expect(r.known.map((k) => [k.date, k.name, k.amountMinor])).toEqual([['2026-12-10', 'Thuê nhà', -600], ['2026-12-20', 'Lương', 2000]]);
    expect(r.endBalanceMinor).toBe(1000 + 2000 - 600);
    // Mỗi tuần: số dư đầu + thu − chi = số dư cuối.
    let prev = r.startBalanceMinor;
    for (const w of r.weeks) {
      expect(prev + w.incomeMinor - w.expenseMinor).toBe(w.endBalanceMinor);
      prev = w.endBalanceMinor;
    }
    expect(r.weeks.reduce((s, w) => s + w.incomeMinor, 0)).toBe(r.incomeMinor);
    expect(r.history).toEqual([]);
  });
  it('chi tiêu thường ngày tính vào chi dự kiến', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-10-05', 3000), exp('2', '2026-11-20', 600)], rules: [] },
      { ...defaultOptions(cfg), recurring: false },
      today,
      cfg,
    );
    expect(r.variablePerDayMinor).toBeGreaterThan(0);
    expect(r.expenseMinor).toBe(r.startBalanceMinor - r.endBalanceMinor);
  });
  it('lịch sử số dư thực tế theo ngày, kết thúc đúng số dư hiện tại', () => {
    const r = buildForecast({ ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-12-01', 300)], rules: [] }, defaultOptions(cfg), today, cfg);
    expect(r.history).toHaveLength(cfg.forecastChartHistoryDays + 1);
    expect(r.history[r.history.length - 1]).toEqual({ date: today, balanceMinor: r.startBalanceMinor });
    expect(r.history.find((h) => h.date === '2026-11-30')!.balanceMinor).toBe(1000);
    expect(r.history.find((h) => h.date === '2026-12-01')!.balanceMinor).toBe(700);
  });
});

describe('dự báo: chi tiết cảnh báo âm và tiến độ dữ liệu', () => {
  it('cảnh báo kèm số dư hiện tại, khoản gây âm và số dư sau đó', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [], rules: [rule({ amountMinor: 1500 })] },
      { ...defaultOptions(cfg), avgSpend: false },
      '2026-12-04',
      cfg,
    );
    expect(r.accountWarnings).toEqual([
      { accountId: 'a1', name: 'a1', firstDate: '2026-12-10', balanceMinor: 1000, due: { name: 'Thuê nhà', amountMinor: -1500 }, afterMinor: -500, currency: 'VND' },
    ]);
  });
  it('trả số ngày dữ liệu và ngưỡng tối thiểu', () => {
    const r = buildForecast({ ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-11-24', 100)], rules: [] }, defaultOptions(cfg), '2026-12-04', cfg);
    expect(r.historyDays).toBe(10);
    expect(r.minHistoryDays).toBe(cfg.forecastMinHistoryDays);
  });
});
