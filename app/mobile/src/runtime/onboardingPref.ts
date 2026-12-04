/**
 * Mục đích: lưu tiến độ Onboarding theo từng người dùng (SecureStore) để thoát giữa chừng vẫn giữ bước đã làm (ONB-02..05).
 * Phụ thuộc: expo-secure-store.
 */
import * as SecureStore from 'expo-secure-store';

const key = (userId: string) => `pfm.onboarding.${userId}`;

/** Đọc giá trị đã lưu; lỗi đọc coi như chưa có. */
export async function loadOnboarding(userId: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key(userId));
  } catch {
    return null;
  }
}

/** Lưu bước hiện tại (số) hoặc 'done'; lỗi lưu không chặn giao diện (chỉ mất tiến độ khi khởi động lại). */
export async function saveOnboarding(userId: string, state: number | 'done'): Promise<void> {
  try {
    await SecureStore.setItemAsync(key(userId), String(state));
  } catch {
    /* bỏ qua */
  }
}
