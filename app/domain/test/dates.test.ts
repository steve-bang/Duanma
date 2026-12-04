import { describe, expect, it } from 'vitest';
import { addDays, addMonthKey, addMonthsAnchored, diffDays, monthRange, parseDate } from '../src';

describe('dates', () => {
  it('neo ngày 31 → ngày cuối tháng ngắn rồi quay lại 31 (REC-BR-002)', () => {
    expect(addMonthsAnchored('2026-01-31', 1, 31)).toBe('2026-02-28');
    expect(addMonthsAnchored('2026-01-31', 2, 31)).toBe('2026-03-31');
    expect(addMonthsAnchored('2028-01-31', 1, 31)).toBe('2028-02-29');
  });
  it('qua năm và lùi tháng', () => {
    expect(addMonthKey('2026-12', 1)).toBe('2027-01');
    expect(addMonthKey('2026-01', -1)).toBe('2025-12');
  });
  it('khoảng tháng lịch, cộng ngày, chênh ngày', () => {
    expect(monthRange('2026-02')).toEqual({ start: '2026-02-01', end: '2026-02-28' });
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-12-04', '2026-12-25')).toBe(21);
  });
  it('ngày không tồn tại bị từ chối', () => {
    expect(() => parseDate('2026-02-30')).toThrow();
    expect(() => parseDate('2026-13-01')).toThrow();
  });
});
