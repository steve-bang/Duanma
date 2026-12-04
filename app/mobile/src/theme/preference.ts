/**
 * Mục đích: lưu và phát tùy chọn giao diện (theo hệ thống/sáng/tối); bền vững qua SecureStore.
 * Quy tắc liên quan: canvas 14.3 Hiển thị. Phụ thuộc: expo-secure-store, ../logic/themePref.
 */
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { parseThemePref, type ThemePref } from '@/logic/themePref';

const KEY = 'pfm.theme';
let current: ThemePref = 'system';
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Nạp tùy chọn đã lưu (gọi một lần khi khởi động); lỗi đọc thì giữ mặc định. */
export async function loadThemePref(): Promise<void> {
  try {
    current = parseThemePref(await SecureStore.getItemAsync(KEY));
    emit();
  } catch {
    /* giữ mặc định */
  }
}

/** Đổi tùy chọn ngay lập tức; lưu bền vững ở nền, lỗi lưu không chặn giao diện. */
export async function setThemePref(p: ThemePref): Promise<void> {
  current = p;
  emit();
  try {
    await SecureStore.setItemAsync(KEY, p);
  } catch {
    /* tùy chọn chỉ mất khi khởi động lại */
  }
}

/** Hook đọc tùy chọn hiện tại. */
export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
  );
}
