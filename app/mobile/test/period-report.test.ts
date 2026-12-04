import { describe, expect, it } from 'vitest';
import { cfg, setup } from '../../data/test/helpers';
import {
  activePreset, buildFilteredReport, buildPeriodReport, defaultFilter, filterRange, formatMillions, isFuturePeriod, monthlyFlows,
  periodLabel, periodRange, presetFilter, scopeToAccount, shiftPeriod, snapAnchor, validateCustomRange,
} from '../src/logic/periodReport';

describe('kỳ báo cáo', () => {
  it('đưa về đầu kỳ, khoảng ngày, nhãn và dịch kỳ qua năm', () => {
    expect(snapAnchor('quarter', '2026-11')).toBe('2026-10');
    expect(snapAnchor('year', '2026-11')).toBe('2026-01');
    expect(snapAnchor('month', '2026-11')).toBe('2026-11');
    expect(periodRange('quarter', '2026-10')).toEqual({ start: '2026-10-01', end: '2026-12-31' });
    expect(periodRange('year', '2024-01')).toEqual({ start: '2024-01-01', end: '2024-12-31' }); // năm nhuận
    expect(periodLabel('quarter', '2026-04')).toBe('2/2026');
    expect(periodLabel('year', '2026-01')).toBe('2026');
    expect(shiftPeriod('quarter', '2026-01', -1)).toBe('2025-10');
    expect(shiftPeriod('year', '2026-01', 1)).toBe('2027-01');
    expect(isFuturePeriod('2027-01', '2026-12')).toBe(true);
    expect(isFuturePeriod('2026-10', '2026-12')).toBe(false);
  });
});

describe('báo cáo theo kỳ và theo tài khoản', () => {
  const mk = () => {
    const s = setup();
    const L = s.ledger;
    const bank = L.createAccount({ name: 'Bank', kind: 'bank', currency: 'VND', openingMinor: 10_000_000 });
    const cash = L.createAccount({ name: 'Cash', kind: 'cash', currency: 'VND', openingMinor: 0 });
    const usd = L.createAccount({ name: 'USD', kind: 'bank', currency: 'USD', openingMinor: 10_000 });
    const inc = L.createCategory({ name: 'Lương', type: 'income' });
    const food = L.createCategory({ name: 'Ăn', type: 'expense' });
    L.createTxn({ type: 'income', accountId: bank.id, categoryId: inc.id, amountMinor: 1_000_000, date: '2026-10-05' });
    L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 200_000, date: '2026-11-05' });
    L.createTxn({ type: 'transfer', fromAccountId: bank.id, toAccountId: cash.id, amountMinor: 500_000, date: '2026-12-01' });
    L.createTxn({ type: 'expense', accountId: cash.id, categoryId: food.id, amountMinor: 50_000, date: '2026-12-02' });
    L.createTxn({ type: 'expense', accountId: usd.id, categoryId: food.id, amountMinor: 300, date: '2026-12-03' });
    return { s, bank, cash, usd };
  };
  const rep = (s: ReturnType<typeof mk>['s'], kind: 'month' | 'quarter' | 'year', a: string) =>
    buildPeriodReport(s.repos.listAccounts(), s.repos.listTxns(), s.repos.listRates(), kind, a, '2026-12-04', cfg);

  it('quý Q4: thu/chi cộng đúng các tháng, chuyển tiền không tính; USD thiếu tỷ giá không bị cộng vào VND', () => {
    const { s } = mk();
    const r = rep(s, 'quarter', '2026-10');
    expect(r.incomeMinor).toBe(1_000_000);
    expect(r.expenseMinor).toBe(250_000); // 200.000 + 50.000, không gồm chuyển tiền và 300 USD
    expect(r.vsPrev.income.pct).toBeNull(); // quý trước rỗng
    expect(r.prevHasData).toBe(false);
  });
  it('theo tài khoản: giữ tiền tệ từng tài khoản, chuyển tiền không là thu/chi, tổng VND khớp báo cáo', () => {
    const { s, bank, cash, usd } = mk();
    const r = rep(s, 'quarter', '2026-10');
    const f = (id: string) => r.accountFlows.find((x) => x.accountId === id)!;
    expect(f(bank.id)).toMatchObject({ currency: 'VND', incomeMinor: 1_000_000, expenseMinor: 200_000, netMinor: 800_000 });
    expect(f(cash.id)).toMatchObject({ currency: 'VND', incomeMinor: 0, expenseMinor: 50_000, netMinor: -50_000 });
    expect(f(usd.id)).toMatchObject({ currency: 'USD', expenseMinor: 300 });
    const vnd = r.accountFlows.filter((x) => x.currency === 'VND');
    expect(vnd.reduce((a, x) => a + x.netMinor, 0)).toBe(r.netMinor);
  });
  it('năm 2026 gồm cả quý; tháng không phát sinh → rỗng', () => {
    const { s } = mk();
    expect(rep(s, 'year', '2026-01').incomeMinor).toBe(1_000_000);
    const empty = rep(s, 'month', '2026-09');
    expect(empty.accountFlows).toEqual([]);
    expect(empty.categories).toEqual([]);
  });
  it('hoàn tiền trừ vào chi ròng theo tài khoản và theo kỳ', () => {
    const { s, bank } = mk();
    const food = s.repos.listCategories().find((c) => c.name === 'Ăn')!;
    const e = s.repos.listTxns().find((t) => t.type === 'expense' && t.accountId === bank.id)!;
    s.ledger.createTxn({ type: 'refund', accountId: bank.id, amountMinor: 50_000, refundOfId: e.id, date: '2026-11-20' });
    const r = rep(s, 'month', '2026-11');
    expect(r.expenseMinor).toBe(150_000);
    expect(r.accountFlows.find((x) => x.accountId === bank.id)!.expenseMinor).toBe(150_000);
    expect(r.categories[0]).toMatchObject({ categoryId: food.id, minor: 150_000 });
  });
});

describe('bộ lọc kỳ và tài khoản (REP-05)', () => {
  it('lựa chọn nhanh: tháng này/trước, quý này, năm nay và nhận ra lựa chọn đang dùng', () => {
    expect(presetFilter('this_month', '2026-12')).toEqual({ kind: 'month', anchor: '2026-12' });
    expect(presetFilter('last_month', '2026-01')).toEqual({ kind: 'month', anchor: '2025-12' });
    expect(presetFilter('this_quarter', '2026-11')).toEqual({ kind: 'quarter', anchor: '2026-10' });
    expect(presetFilter('this_year', '2026-11')).toEqual({ kind: 'year', anchor: '2026-01' });
    expect(activePreset(defaultFilter('2026-12'), '2026-12')).toBe('this_month');
    expect(activePreset({ kind: 'month', anchor: '2026-05' }, '2026-12')).toBeNull();
    expect(activePreset({ kind: 'custom', anchor: '2026-12' }, '2026-12')).toBeNull();
  });
  it('khoảng tùy chọn: đảo đầu/cuối và kiểm tra hợp lệ', () => {
    expect(filterRange({ kind: 'custom', anchor: '2026-12', from: '2026-12-10', to: '2026-12-02' })).toEqual({ start: '2026-12-02', end: '2026-12-10' });
    expect(filterRange({ kind: 'custom', anchor: '2026-12', from: '2026-12-10' })).toEqual({ start: '2026-12-10', end: '2026-12-10' });
    expect(validateCustomRange(undefined, '2026-12-01', '2026-12-04')).toBe('missing');
    expect(validateCustomRange('2026-12-05', '2026-12-01', '2026-12-04')).toBe('order');
    expect(validateCustomRange('2026-12-01', '2026-12-09', '2026-12-04')).toBe('future');
    expect(validateCustomRange('2026-12-01', '2026-12-04', '2026-12-04')).toBe('ok');
  });
  it('định dạng triệu theo design: 25,0 / 8,45 / 10,0 / −1,5', () => {
    expect(formatMillions(25_000_000, 0)).toBe('25,0');
    expect(formatMillions(8_450_000, 0)).toBe('8,45');
    expect(formatMillions(10_000_000, 0)).toBe('10,0');
    expect(formatMillions(-1_500_000, 0)).toBe('−1,5');
    expect(formatMillions(0, 0)).toBe('0,0');
  });

  const mk = () => {
    const s = setup();
    const L = s.ledger;
    const bank = L.createAccount({ name: 'Bank', kind: 'bank', currency: 'VND', openingMinor: 10_000_000 });
    const cash = L.createAccount({ name: 'Cash', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
    const usd = L.createAccount({ name: 'USD', kind: 'bank', currency: 'USD', openingMinor: 10_000 });
    const inc = L.createCategory({ name: 'Lương', type: 'income' });
    const food = L.createCategory({ name: 'Ăn', type: 'expense' });
    L.createTxn({ type: 'income', accountId: bank.id, categoryId: inc.id, amountMinor: 5_000_000, date: '2026-12-01' });
    L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 200_000, date: '2026-12-02' });
    L.createTxn({ type: 'expense', accountId: cash.id, categoryId: food.id, amountMinor: 50_000, date: '2026-11-02' });
    L.createTxn({ type: 'transfer', fromAccountId: bank.id, toAccountId: cash.id, amountMinor: 700_000, date: '2026-12-03' });
    L.createTxn({ type: 'expense', accountId: usd.id, categoryId: food.id, amountMinor: 300, date: '2026-12-03' });
    return { s, bank, cash, usd };
  };
  const filt = (s: ReturnType<typeof mk>['s'], f: Parameters<typeof buildFilteredReport>[3]) =>
    buildFilteredReport(s.repos.listAccounts(), s.repos.listTxns(), s.repos.listRates(), f, '2026-12-04', cfg);

  it('lọc theo tài khoản: chuyển tiền tính vào số dư nhưng không vào thu/chi', () => {
    const { s, bank, cash } = mk();
    const all = filt(s, defaultFilter('2026-12'));
    expect(all.incomeMinor).toBe(5_000_000);
    expect(all.accountCount).toBe(3);
    const b = filt(s, { ...defaultFilter('2026-12'), accountId: bank.id });
    expect(b).toMatchObject({ incomeMinor: 5_000_000, expenseMinor: 200_000, accountCount: 1, currency: 'VND' });
    expect(b.endBalanceMinor).toBe(10_000_000 + 5_000_000 - 200_000 - 700_000);
    const c = filt(s, { ...defaultFilter('2026-12'), accountId: cash.id });
    expect(c).toMatchObject({ incomeMinor: 0, expenseMinor: 0 });
    expect(c.endBalanceMinor).toBe(1_000_000 - 50_000 + 700_000);
    expect(scopeToAccount(s.repos.listTxns(), cash.id).some((t) => t.type === 'transfer')).toBe(true);
  });
  it('lọc tài khoản ngoại tệ giữ tiền tệ gốc của tài khoản, không quy đổi', () => {
    const { s, usd } = mk();
    const r = filt(s, { ...defaultFilter('2026-12'), accountId: usd.id });
    expect(r).toMatchObject({ currency: 'USD', expenseMinor: 300, incomeMinor: 0 });
    expect(r.endBalanceMinor).toBe(10_000 - 300);
  });
  it('khoảng tùy chọn: chỉ tính trong khoảng, không có so sánh kỳ trước; số dư cuối kỳ là đến hết ngày cuối', () => {
    const { s, bank } = mk();
    const r = filt(s, { kind: 'custom', anchor: '2026-12', from: '2026-12-02', to: '2026-12-02', accountId: bank.id });
    expect(r).toMatchObject({ incomeMinor: 0, expenseMinor: 200_000, prevHasData: false });
    expect(r.endBalanceMinor).toBe(10_000_000 + 5_000_000 - 200_000);
  });
  it('6 tháng gần nhất: đủ 6 tháng cũ → mới, tháng trống bằng 0, ròng = thu − chi', () => {
    const { s } = mk();
    const m = monthlyFlows(s.repos.listAccounts(), s.repos.listTxns(), s.repos.listRates(), undefined, 6, '2026-12-04', cfg);
    expect(m.months.map((x) => x.month)).toEqual(['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12']);
    expect(m.months[0]).toMatchObject({ incomeMinor: 0, expenseMinor: 0, netMinor: 0 });
    expect(m.months[4]).toMatchObject({ expenseMinor: 50_000, netMinor: -50_000 });
    expect(m.months[5]).toMatchObject({ incomeMinor: 5_000_000, expenseMinor: 200_000, netMinor: 4_800_000 });
  });
});
