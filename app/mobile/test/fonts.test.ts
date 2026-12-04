import { describe, expect, it, vi } from 'vitest';

vi.mock('@expo-google-fonts/inter', () => ({
  Inter_400Regular: 1,
  Inter_500Medium: 2,
  Inter_600SemiBold: 3,
  Inter_700Bold: 4,
}));
import { interFamily, withInter } from '../src/theme/fonts';

describe('interFamily', () => {
  it('ánh xạ độ đậm token sang họ font Inter', () => {
    expect(interFamily('400')).toBe('Inter_400Regular');
    expect(interFamily('500')).toBe('Inter_500Medium');
    expect(interFamily('600')).toBe('Inter_600SemiBold');
    expect(interFamily(700)).toBe('Inter_700Bold');
  });
  it('độ đậm lạ hoặc thiếu dùng bản thường', () => {
    expect(interFamily('900')).toBe('Inter_400Regular');
    expect(interFamily(undefined)).toBe('Inter_400Regular');
  });
});

describe('withInter', () => {
  it('đổi độ đậm thành họ font và bỏ fontWeight để không chọn sai/đậm giả trên Android', () => {
    const out = withInter({ fontSize: 16, fontWeight: '600', lineHeight: 24 });
    expect(out).toEqual({ fontSize: 16, lineHeight: 24, fontFamily: 'Inter_600SemiBold' });
    expect('fontWeight' in out).toBe(false);
  });
  it('không có độ đậm thì dùng bản thường', () => {
    expect(withInter({ fontSize: 12 })).toEqual({ fontSize: 12, fontFamily: 'Inter_400Regular' });
  });
});
