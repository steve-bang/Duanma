/**
 * Mục đích: quy tắc khóa lại ứng dụng sau khi ở nền (thuần hàm, dễ kiểm thử).
 * Quy tắc liên quan: 4.9 (khóa sinh trắc); thời gian chờ lấy từ cấu hình `security.autoLockSeconds`.
 * Phụ thuộc: không.
 */

/**
 * Có nên khóa lại khi ứng dụng trở lại tiền cảnh không.
 * @param backgroundedAtMs thời điểm vào nền (null nếu chưa từng vào nền kể từ lần mở khóa)
 * @param autoLockSeconds 0 = khóa ngay mỗi lần quay lại
 * @param lockEnabled người dùng đã bật khóa ứng dụng
 */
export function shouldAutoLock(
  backgroundedAtMs: number | null,
  nowMs: number,
  autoLockSeconds: number,
  lockEnabled: boolean,
): boolean {
  if (!lockEnabled || backgroundedAtMs === null) return false;
  return nowMs - backgroundedAtMs >= Math.max(0, autoLockSeconds) * 1000;
}
