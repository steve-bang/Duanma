/**
 * Mục đích: đếm số lần xuất báo cáo của người dùng trong từng tháng (hạn mức gói Free, REP-BR-013); lưu cục bộ bằng SecureStore.
 * Phụ thuộc: expo-secure-store.
 */
import * as SecureStore from 'expo-secure-store';

const key = (userId: string, month: string) => `pfm.exports.${userId}.${month}`;

/** Số lần đã xuất trong tháng "YYYY-MM"; lỗi đọc coi như 0. */
export async function exportCount(userId: string, month: string): Promise<number> {
  try {
    const n = Number(await SecureStore.getItemAsync(key(userId, month)));
    return Number.isInteger(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

/** Ghi nhận thêm một lần xuất; trả số lần mới. */
export async function recordExport(userId: string, month: string): Promise<number> {
  const n = (await exportCount(userId, month)) + 1;
  try {
    await SecureStore.setItemAsync(key(userId, month), String(n));
  } catch {
    /* mất bộ đếm chỉ làm hạn mức nới ra, không chặn người dùng */
  }
  return n;
}
