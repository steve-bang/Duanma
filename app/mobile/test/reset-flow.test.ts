import { describe, expect, it } from 'vitest';
import {
  formatHhMm,
  formatMmSs,
  maskEmail,
  passwordRules,
  remainingSeconds,
  resetErrorTarget,
  rulesPass,
} from '../src/logic/resetFlow';

describe('resetFlow', () => {
  it('đếm ngược: còn lại không âm, làm tròn lên, thiếu mốc thì 0', () => {
    const now = Date.parse('2026-12-04T10:00:00Z');
    expect(remainingSeconds('2026-12-04T10:09:12Z', now)).toBe(552);
    expect(remainingSeconds('2026-12-04T10:00:00.400Z', now)).toBe(1);
    expect(remainingSeconds('2026-12-04T09:59:00Z', now)).toBe(0);
    expect(remainingSeconds(undefined, now)).toBe(0);
    expect(remainingSeconds('không phải ngày', now)).toBe(0);
  });
  it('định dạng mm:ss và giờ:phút', () => {
    expect(formatMmSs(552)).toBe('09:12');
    expect(formatMmSs(42)).toBe('00:42');
    expect(formatMmSs(-3)).toBe('00:00');
    expect(formatHhMm(new Date(2026, 11, 4, 14, 32).toISOString())).toBe('14:32');
  });
  it('che email giữ chữ đầu và tên miền', () => {
    expect(maskEmail('sang@email.com')).toBe('s***@email.com');
    expect(maskEmail('a@x.vn')).toBe('a***@x.vn');
    expect(maskEmail('khong-co-at')).toBe('khong-co-at');
  });
  it('quy tắc mật khẩu: độ dài, chữ và số, và "khác mật khẩu gần đây" do dịch vụ báo', () => {
    expect(passwordRules('', 8, false).map((r) => r.status)).toEqual(['todo', 'todo', 'todo']);
    expect(passwordRules('abc1', 8, false).map((r) => r.status)).toEqual(['todo', 'ok', 'todo']);
    expect(passwordRules('matkhau123', 8, false).map((r) => r.status)).toEqual(['ok', 'ok', 'ok']);
    expect(rulesPass(passwordRules('matkhau123', 8, false))).toBe(true);
    const rejected = passwordRules('matkhau123', 8, true);
    expect(rejected[2]?.status).toBe('fail');
    expect(rulesPass(rejected)).toBe(false);
  });
  it('lỗi hiện đúng trường gây lỗi (WCAG 3.3.1)', () => {
    expect(resetErrorTarget('auth.error.code_invalid')).toBe('code');
    expect(resetErrorTarget('auth.error.weak')).toBe('password');
    expect(resetErrorTarget('auth.error.recent')).toBe('password');
    expect(resetErrorTarget('auth.error.mismatch')).toBe('confirm');
    expect(resetErrorTarget('auth.error.code_expired')).toBe('banner');
    expect(resetErrorTarget('auth.error.too_many')).toBe('banner');
  });
});
