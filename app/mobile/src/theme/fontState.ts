/**
 * Mục đích: phát trạng thái "đã nạp Inter" cho toàn app; lỗi nạp thì giữ font hệ thống (không chặn app).
 * Phụ thuộc: expo-font, ./fonts.
 */
import * as Font from 'expo-font';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { INTER_FONTS } from './fonts';

let ready = false;
const subs = new Set<() => void>();

/** Nạp font một lần khi khởi động; xong thì thông báo để giao diện đổi sang Inter. Lỗi chỉ bỏ qua. */
export async function loadInter(): Promise<void> {
  try {
    await Font.loadAsync(INTER_FONTS);
    ready = true;
    subs.forEach((f) => f());
  } catch {
    /* giữ font hệ thống */
  }
}

/** Hook: true khi Inter đã sẵn sàng. */
export function useFontsReady(): boolean {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => ready,
  );
}

/**
 * Hook: true khi Inter đã nạp xong HOẶC đã chờ quá `waitMs` (lỗi/chậm thì dùng font hệ thống).
 * Dùng để giữ màn chờ lúc mở app, tránh chữ đổi font giữa chừng làm nhảy bố cục.
 */
export function useFontsSettled(waitMs: number): boolean {
  const ok = useFontsReady();
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (ok) return;
    const id = setTimeout(() => setTimedOut(true), waitMs);
    return () => clearTimeout(id);
  }, [ok, waitMs]);
  return ok || timedOut;
}
