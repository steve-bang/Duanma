import { describe, expect, it } from 'vitest';
import type { Account, Occurrence, RecurringRule } from '@pfm/domain';
import { buildCalendar, monthTotals } from '../src/logic/recurringVm';

const rule = (o: Partial<RecurringRule>): RecurringRule => ({
  id: 'r1', userId: 'u', name: 'Tiền nhà', kind: 'expense', amountMinor: 5_000_000, categoryId: 'c', accountId: 'a1',
  frequency: 'month', interval: 1, startDate: '2026-01-05', mode: 'ask', status: 'active', processedThrough: null, ...o,
});
const acc = (id: string, currency: string) => ({ id, currency }) as Account;

describe('thu/chi định kỳ dự kiến trong tháng', () => {
  it('cộng đủ số lần trong tháng, tách thu và chi', () => {
    const rules = [rule({}), rule({ id: 'r2', kind: 'income', amountMinor: 25_000_000, startDate: '2026-01-01' }), rule({ id: 'r3', frequency: 'week', startDate: '2026-12-01', amountMinor: 100 })];
    const r = monthTotals(rules, [acc('a1', 'VND')], '2026-12', 'VND');
    expect(r.incomeMinor).toBe(25_000_000);
    expect(r.expenseMinor).toBe(5_000_000 + 5 * 100); // 1, 8, 15, 22, 29/12
  });
  it('bỏ quy tắc tạm dừng, đã kết thúc, khác tiền tệ gốc, quá ngày kết thúc', () => {
    const rules = [rule({ status: 'paused' }), rule({ id: 'r2', status: 'ended' }), rule({ id: 'r3', accountId: 'usd' }), rule({ id: 'r4', endDate: '2026-11-30' })];
    expect(monthTotals(rules, [acc('a1', 'VND'), acc('usd', 'USD')], '2026-12', 'VND')).toEqual({ incomeMinor: 0, expenseMinor: 0 });
  });
});

describe('trả nợ định kỳ (LIA-13)', () => {
  const debt = rule({ id: 'd1', kind: 'debt', liabilityId: 'l1', amountMinor: 1_120_000, startDate: '2026-01-10' });
  it('tính như khoản chi trong tổng tháng; lịch đánh dấu chấm chi', () => {
    expect(monthTotals([debt], [acc('a1', 'VND')], '2026-12', 'VND')).toEqual({ incomeMinor: 0, expenseMinor: 1_120_000 });
    const c = buildCalendar([debt], [], '2026-12');
    expect(c.items[0]).toMatchObject({ kind: 'expense', amountMinor: 1_120_000 });
    expect(c.marks['2026-12-10']).toEqual({ expense: true, income: false });
  });
});

describe('lịch đến hạn', () => {
  it('lưới bắt đầu Thứ Hai, 1/12/2026 là Thứ Ba', () => {
    const c = buildCalendar([], [], '2026-12');
    expect(c.weeks[0]![0]).toBeNull();
    expect(c.weeks[0]![1]).toBe('2026-12-01');
    expect(c.weeks.every((w) => w.length === 7)).toBe(true);
    expect(c.weeks.flat().filter(Boolean)).toHaveLength(31);
  });
  it('đánh dấu ngày, sắp theo ngày, nhận biết lần chờ xác nhận', () => {
    const rules = [rule({}), rule({ id: 'r2', name: 'Lương', kind: 'income', startDate: '2026-01-05' })];
    const occ = [{ ruleId: 'r1', dueDate: '2026-12-05', status: 'pending' }] as Occurrence[];
    const c = buildCalendar(rules, occ, '2026-12');
    expect(c.marks['2026-12-05']).toEqual({ expense: true, income: true });
    expect(c.items.map((i) => [i.date, i.name, i.pending])).toEqual([['2026-12-05', 'Lương', false], ['2026-12-05', 'Tiền nhà', true]]);
  });
  it('tháng 2 neo ngày cuối kỳ', () => {
    const c = buildCalendar([rule({ startDate: '2026-01-31' })], [], '2026-02');
    expect(c.items.map((i) => i.date)).toEqual(['2026-02-28']);
  });
});

import { t, tf } from '@pfm/i18n';
import { freqText } from '../src/logic/recurringLabel';
describe('nhãn tần suất', () => {
  it('hằng tháng kèm ngày, mỗi N kỳ, hằng tuần', () => {
    expect(freqText({ frequency: 'month', interval: 1, startDate: '2026-01-05' }, { t, tf })).toBe('Hằng tháng · ngày 5');
    expect(freqText({ frequency: 'week', interval: 2, startDate: '2026-01-05' }, { t, tf })).toBe('Mỗi 2 tuần');
    expect(freqText({ frequency: 'week', interval: 1, startDate: '2026-01-05' }, { t, tf })).toBe('Hằng tuần');
  });
});

import { upcomingRules } from '../src/logic/recurringVm';
describe('upcomingRules', () => {
  const mk = (id: string, name: string, startDate: string, status: 'active' | 'paused' = 'active') =>
    ({ id, name, kind: 'expense', amountMinor: 1, categoryId: 'c', accountId: 'a', frequency: 'month', interval: 1, startDate, mode: 'ask', status, processedThrough: null }) as never;
  it('sắp theo ngày gần nhất, bỏ tạm dừng, cắt theo max', () => {
    const rows = upcomingRules([mk('1', 'B', '2026-01-20'), mk('2', 'A', '2026-01-10'), mk('3', 'C', '2026-01-12', 'paused'), mk('4', 'D', '2026-01-25')], '2026-12-05', 2);
    expect(rows.map((r) => r.rule.id)).toEqual(['2', '1']);
  });
  it('max 0 → rỗng', () => {
    expect(upcomingRules([mk('1', 'B', '2026-01-20')], '2026-12-05', 0)).toEqual([]);
  });
});
