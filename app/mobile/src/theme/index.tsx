/**
 * Mục đích: cung cấp màu, khoảng cách, bo góc, chữ từ design token (sáng/tối theo hệ thống).
 * Quy tắc liên quan: 4.8 UX/UI, design system "PFM Mobile" (Stripe-inspired), chế độ tối.
 * Phụ thuộc: ./tokens.generated (sinh từ ds/tokens.json).
 */
import { useColorScheme, type TextStyle } from 'react-native';
import { resolveScheme } from '@/logic/themePref';
import { useThemePref } from './preference';
import { withInter } from './fonts';
import { useFontsReady } from './fontState';
import { colors, radius, spacing, typeScale } from './tokens.generated';

export type Palette = Record<keyof (typeof colors)['light'], string>;
export type TypeName = keyof typeof typeScale;

/** Vùng chạm tối thiểu (pt). */
export const MIN_TOUCH = 44;

export function useTheme() {
  const system = useColorScheme();
  const pref = useThemePref();
  const dark = resolveScheme(pref, system) === 'dark';
  const c = (dark ? colors.dark : colors.light) as Palette;
  /** Kiểu chữ theo token; số tiền dùng chữ số cùng độ rộng (tabular). */
  const inter = useFontsReady(); // chỉ dùng Inter khi đã nạp xong; chưa nạp/lỗi thì font hệ thống
  const text = (name: TypeName, color: keyof Palette = 'ink'): TextStyle => ({
    ...(inter
      ? (withInter(typeScale[name] as unknown as { fontWeight?: string }) as TextStyle)
      : (typeScale[name] as unknown as TextStyle)),
    color: c[color],
    ...(name.startsWith('amount') ? { fontVariant: ['tabular-nums'] } : {}),
  });
  return { c, dark, s: spacing, r: radius, text };
}
