/**
 * Mục đích: lưu và phát chế độ xem Cá nhân / Gia đình (FAM-08); bền vững qua SecureStore.
 * Quy tắc liên quan: FAM-BR-005 (chế độ hiện tại luôn hiện ở đầu màn hình). Phụ thuộc: expo-secure-store.
 */
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

export type ViewMode = 'personal' | 'family';
const KEY = 'pfm.view_mode';
let current: ViewMode = 'personal';
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Nạp chế độ đã lưu khi khởi động; lỗi đọc thì giữ Cá nhân. */
export async function loadViewMode(): Promise<void> {
  try {
    current = (await SecureStore.getItemAsync(KEY)) === 'family' ? 'family' : 'personal';
    emit();
  } catch {
    /* giữ mặc định */
  }
}

export async function setViewMode(m: ViewMode): Promise<void> {
  current = m;
  emit();
  try {
    await SecureStore.setItemAsync(KEY, m);
  } catch {
    /* chỉ mất khi khởi động lại */
  }
}

export function useViewMode(): ViewMode {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
  );
}
