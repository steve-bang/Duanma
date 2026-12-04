import { describe, expect, it } from 'vitest';
import { shouldAutoLock } from '../src/logic/session';

describe('khóa lại sau khi ở nền', () => {
  it('chỉ khóa khi người dùng bật khóa và đã ở nền đủ lâu', () => {
    expect(shouldAutoLock(1_000, 61_000, 60, true)).toBe(true);
    expect(shouldAutoLock(1_000, 60_999, 60, true)).toBe(false);
    expect(shouldAutoLock(1_000, 61_000, 60, false)).toBe(false);
  });
  it('chưa từng vào nền thì không khóa; 0 giây = khóa ngay', () => {
    expect(shouldAutoLock(null, 99_000, 0, true)).toBe(false);
    expect(shouldAutoLock(5_000, 5_000, 0, true)).toBe(true);
  });
  it('giá trị âm được coi như 0', () => {
    expect(shouldAutoLock(5_000, 5_000, -10, true)).toBe(true);
  });
});
