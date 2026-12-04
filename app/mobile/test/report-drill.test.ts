import { describe, expect, it } from 'vitest';
import type { Txn } from '@pfm/domain';
import { dayMonth, drillTotals, groupByDate, weekdayOf } from '../src/logic/reportDrill';

const base = { userId: 'u', version: 1, createdAt: 'x', updatedAt: 'x' };
const e = (id: string, date: string, amountMinor: number): Txn => ({ ...base, id, type: 'expense', accountId: 'a', categoryId: 'c', amountMinor, date });
const r = (id: string, date: string, amountMinor: number): Txn => ({ ...base, id, type: 'refund', accountId: 'a', amountMinor, date });

describe('reportDrill', () => {
  it('tổng chi ròng trừ hoàn tiền và đếm giao dịch', () => {
    const t = drillTotals([e('1', '2026-12-04', 150_000), e('2', '2026-12-01', 1_200_000), r('3', '2026-12-01', 300_000)]);
    expect(t).toEqual({ netExpenseMinor: 1_050_000, count: 3, hasRefund: true });
    expect(drillTotals([])).toEqual({ netExpenseMinor: 0, count: 0, hasRefund: false });
  });
  it('gom theo ngày, giữ thứ tự mới → cũ', () => {
    const g = groupByDate([e('1', '2026-12-04', 1), e('2', '2026-12-04', 2), e('3', '2026-12-01', 3)]);
    expect(g.map((x) => [x.date, x.items.length])).toEqual([['2026-12-04', 2], ['2026-12-01', 1]]);
  });
  it('thứ trong tuần theo lịch: 01/12/2026 là thứ Ba; 04/12/2026 là thứ Sáu; DD/MM', () => {
    expect(weekdayOf('2026-12-01')).toBe(2);
    expect(weekdayOf('2026-12-04')).toBe(5);
    expect(weekdayOf('2024-02-29')).toBe(4);
    expect(dayMonth('2026-12-01')).toBe('01/12');
  });
});
