import { describe, expect, it } from 'vitest';
import { balanceAfter, startForDay } from '../src/logic/recurringForm';

describe('chọn vào ngày N', () => {
  it('ngày còn trong tháng này thì lấy tháng này', () => expect(startForDay('2026-12-05', 20)).toBe('2026-12-20'));
  it('ngày đã qua thì sang tháng sau', () => expect(startForDay('2026-12-05', 3)).toBe('2027-01-03'));
  it('hôm nay đúng ngày đó thì lấy hôm nay', () => expect(startForDay('2026-12-05', 5)).toBe('2026-12-05'));
  it('ngày 31 bỏ qua tháng không đủ ngày', () => expect(startForDay('2026-04-10', 31)).toBe('2026-05-31'));
  it('ngày 30 tháng 2 bỏ qua sang tháng 3', () => expect(startForDay('2026-02-01', 30)).toBe('2026-03-30'));
  it('kẹp ngày ngoài khoảng', () => {
    expect(startForDay('2026-12-05', 0)).toBe('2027-01-01');
    expect(startForDay('2026-12-05', 99)).toBe('2026-12-31');
  });
});
describe('số dư sau khi ghi', () => {
  it('chi trừ, thu cộng', () => {
    expect(balanceAfter(150000, 'expense', 260000)).toBe(-110000);
    expect(balanceAfter(150000, 'income', 100)).toBe(150100);
  });
});
