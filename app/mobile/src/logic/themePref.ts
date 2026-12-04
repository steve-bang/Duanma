/**
 * Mục đích: chọn bảng màu hiển thị từ tùy chọn người dùng và cài đặt hệ thống — logic thuần.
 * Quy tắc liên quan: 4.8 (chế độ tối), canvas 14.3 Hiển thị. Phụ thuộc: không.
 */
export type ThemePref = 'system' | 'light' | 'dark';
export const THEME_PREFS: ThemePref[] = ['system', 'light', 'dark'];

/** Giá trị đọc từ bộ nhớ → tùy chọn hợp lệ; lạ hoặc thiếu thì theo hệ thống. */
export function parseThemePref(raw: string | null | undefined): ThemePref {
  return raw === 'light' || raw === 'dark' ? raw : 'system';
}

/** Chế độ thực dùng: tùy chọn rõ ràng thắng; "theo hệ thống" lấy từ máy (mặc định sáng). */
export function resolveScheme(pref: ThemePref, system: 'light' | 'dark' | null | undefined): 'light' | 'dark' {
  if (pref !== 'system') return pref;
  return system === 'dark' ? 'dark' : 'light';
}
