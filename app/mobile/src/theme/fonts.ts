/**
 * Mục đích: ánh xạ độ đậm của token chữ sang họ font Inter đã nạp (RN không tự chọn đậm/nhạt cho font tùy chỉnh).
 * Quy tắc liên quan: design system dùng Inter; thiếu font thì dùng font hệ thống (không vỡ bố cục).
 * Phụ thuộc: @expo-google-fonts/inter.
 */
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';

/** Các tệp font cần nạp (khóa = tên họ font dùng trong style). */
export const INTER_FONTS = { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold };

const BY_WEIGHT: Record<string, keyof typeof INTER_FONTS> = {
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
};

/** Họ font Inter theo độ đậm của token; độ đậm lạ dùng bản thường. */
export function interFamily(weight: string | number | undefined): keyof typeof INTER_FONTS {
  return BY_WEIGHT[String(weight ?? '400')] ?? 'Inter_400Regular';
}

/**
 * Kiểu chữ khi dùng Inter: đổi độ đậm thành họ font tương ứng và BỎ `fontWeight`.
 * Giữ cả hai trên Android dễ chọn sai độ đậm hoặc in đậm giả chồng lên họ font đã đậm sẵn.
 */
export function withInter<T extends { fontWeight?: string | number } & Record<string, unknown>>(
  style: T,
): Omit<T, 'fontWeight'> & { fontFamily: string } {
  const { fontWeight, ...rest } = style;
  return { ...rest, fontFamily: interFamily(fontWeight) };
}
