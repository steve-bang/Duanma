import { describe, expect, it } from 'vitest';
import { parseThemePref, resolveScheme } from '../src/logic/themePref';

describe('tùy chọn giao diện', () => {
  it('đọc giá trị lưu: lạ/thiếu → theo hệ thống', () => {
    expect(parseThemePref('dark')).toBe('dark');
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref('xyz')).toBe('system');
    expect(parseThemePref(null)).toBe('system');
    expect(parseThemePref(undefined)).toBe('system');
  });
  it('tùy chọn rõ ràng thắng hệ thống; theo hệ thống thì lấy từ máy, mặc định sáng', () => {
    expect(resolveScheme('dark', 'light')).toBe('dark');
    expect(resolveScheme('light', 'dark')).toBe('light');
    expect(resolveScheme('system', 'dark')).toBe('dark');
    expect(resolveScheme('system', null)).toBe('light');
  });
});
