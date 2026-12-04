/**
 * Mục đích: lưu và phát tùy chọn "ẩn số dư mặc định"; bền vững qua SecureStore.
 * Quy tắc liên quan: canvas 15.1 Quyền riêng tư / Che nội dung. Phụ thuộc: expo-secure-store.
 */
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

const KEY = 'pfm.hide_balances';
let current = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Nạp tùy chọn đã lưu khi khởi động; lỗi đọc thì giữ mặc định (hiện số dư). */
export async function loadHideBalances(): Promise<void> {
  try {
    current = (await SecureStore.getItemAsync(KEY)) === '1';
    emit();
  } catch {
    /* giữ mặc định */
  }
}

/** Đổi tùy chọn ngay; lưu ở nền, lỗi lưu không chặn giao diện. */
export async function setHideBalances(on: boolean): Promise<void> {
  current = on;
  emit();
  try {
    await SecureStore.setItemAsync(KEY, on ? '1' : '0');
  } catch {
    /* chỉ mất khi khởi động lại */
  }
}

/** Hook đọc tùy chọn hiện tại. */
export function useHideBalances(): boolean {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
  );
}
