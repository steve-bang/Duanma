import { describe, expect, it } from 'vitest';
import { earliestDate, monthsSince } from '../src/logic/wealthVm';

describe('monthsSince / earliestDate', () => {
  it('đếm cả tháng đầu và tháng hiện tại', () => {
    expect(monthsSince('2026-10-15', '2026-12-05', 60)).toBe(3);
    expect(monthsSince('2025-12-01', '2026-12-05', 60)).toBe(13);
  });
  it('cắt theo max, tối thiểu 1, rỗng → 1', () => {
    expect(monthsSince('2015-01-01', '2026-12-05', 60)).toBe(60);
    expect(monthsSince('2026-12-05', '2026-12-05', 60)).toBe(1);
    expect(monthsSince(undefined, '2026-12-05', 60)).toBe(1);
  });
  it('earliestDate', () => {
    expect(earliestDate([])).toBeUndefined();
    expect(earliestDate(['2026-03-01', '2025-01-02', '2026-01-01'])).toBe('2025-01-02');
  });
});
