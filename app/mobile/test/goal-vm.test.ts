import { describe, expect, it } from 'vitest';
import { monthlyNeeded, monthsUntil } from '../src/logic/goalVm';

describe('goalVm', () => {
  it('monthsUntil làm tròn lên, tối thiểu 1, quá hạn → null', () => {
    expect(monthsUntil('2026-12-05', '2027-12-31')).toBe(13);
    expect(monthsUntil('2026-12-05', '2027-01-05')).toBe(1);
    expect(monthsUntil('2026-12-05', '2026-12-20')).toBe(1);
    expect(monthsUntil('2026-12-05', '2026-12-05')).toBeNull();
    expect(monthsUntil('2026-12-05', '2026-01-01')).toBeNull();
  });
  it('monthlyNeeded', () => {
    const g = { targetMinor: 90_000_000, currentMinor: 45_000_000, targetDate: '2027-12-05' };
    expect(monthlyNeeded(g, '2026-12-05')).toBe(3_750_000);
    expect(monthlyNeeded({ ...g, targetDate: undefined }, '2026-12-05')).toBeNull();
    expect(monthlyNeeded({ ...g, currentMinor: 90_000_000 }, '2026-12-05')).toBeNull();
    expect(monthlyNeeded({ ...g, targetDate: '2026-01-01' }, '2026-12-05')).toBeNull();
  });
});
