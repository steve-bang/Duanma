import { describe, expect, it } from 'vitest';
import { comparePayoff, periodDate } from '../src/logic/liabilityPlan';

describe('liabilityPlan', () => {
  it('periodDate: kỳ 1 là lần tới theo ngày đến hạn', () => {
    expect(periodDate('2026-12-05', '2027-03-15', 1)).toBe('2026-12-15');
    expect(periodDate('2026-12-20', '2027-03-15', 1)).toBe('2027-01-15');
    expect(periodDate('2026-12-05', '2027-03-15', 3)).toBe('2027-02-15');
    expect(periodDate('2026-12-05', undefined, 1)).toBe('2027-01-05');
  });
  it('periodDate: ngày 31 co về cuối tháng ngắn', () => {
    expect(periodDate('2026-01-10', '2027-01-31', 2)).toBe('2026-02-28');
  });
  it('comparePayoff: trả thêm rút ngắn kỳ và giảm lãi', () => {
    const c = comparePayoff(120_000_000, 12, 24, 2_000_000, '2026-12-05');
    expect(c).not.toBeNull();
    expect(c!.extra!.months).toBeLessThan(24);
    expect(c!.extra!.savedInterestMinor).toBeGreaterThan(0);
    expect(c!.keep.months).toBe(24);
  });
  it('comparePayoff: phí tất toán sớm trừ vào lãi tiết kiệm; không nhập % thì phí 0', () => {
    const a = comparePayoff(120_000_000, 12, 24, 2_000_000, '2026-12-05')!;
    expect(a.extra!.feeMinor).toBe(0);
    expect(a.extra!.netSavedMinor).toBe(a.extra!.savedInterestMinor);
    const b = comparePayoff(120_000_000, 12, 24, 2_000_000, '2026-12-05', undefined, 2)!;
    expect(b.extra!.feeMinor).toBeGreaterThan(0);
    expect(b.extra!.netSavedMinor).toBe(b.extra!.savedInterestMinor - b.extra!.feeMinor);
  });
  it('comparePayoff: thiếu lãi suất / dư nợ 0 / số kỳ sai → null; không trả thêm → extra null', () => {
    expect(comparePayoff(1000, undefined, 12, 0, '2026-12-05')).toBeNull();
    expect(comparePayoff(0, 10, 12, 0, '2026-12-05')).toBeNull();
    expect(comparePayoff(1000, 10, 0, 0, '2026-12-05')).toBeNull();
    expect(comparePayoff(100_000_000, 10, 12, 0, '2026-12-05')!.extra).toBeNull();
  });
});
