/**
 * Mục đích: lưu tiến độ Onboarding theo từng người dùng (SecureStore) để thoát giữa chừng vẫn giữ bước đã làm (ONB-02..05).
 * Phụ thuộc: expo-secure-store.
 */
import * as SecureStore from 'expo-secure-store';

const key = (userId: string) => `pfm.onboarding.${userId}`;
const refsKey = (userId: string) => `pfm.onboarding.${userId}.refs`;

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

/** Đọc tham chiếu lưu bền (chuỗi JSON thô; parse ở logic/onboardingVm.parseRefs). */
export async function loadOnboardingRefs(userId: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(refsKey(userId));
  } catch {
    return null;
  }
}

/** Lưu tham chiếu; lỗi lưu không chặn giao diện. */
export async function saveOnboardingRefs(userId: string, json: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(refsKey(userId), json);
  } catch {
    /* bỏ qua */
  }
}
