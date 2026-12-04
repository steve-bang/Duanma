/**
 * Mục đích: logic thuần cho luồng quên/đặt lại mật khẩu và khóa đăng nhập tạm (AUTH-04/05/06/10): đếm ngược, che email,
 * danh sách quy tắc mật khẩu, và chỗ hiển thị lỗi (đúng trường gây lỗi, WCAG 3.3.1).
 * Quy tắc liên quan: AUTH-BR-004 (mật khẩu), AUTH-BR-006 (khóa tạm), AUTH-BR-009 (không lộ email có tồn tại).
 * Phụ thuộc: không (nhận giá trị từ cấu hình qua tham số).
 */
import type { MessageKey } from '@pfm/i18n';

export type ResetPhase = 'email' | 'code' | 'password';

/** Số giây còn lại đến thời điểm `untilIso` (không âm); thiếu mốc thì 0. */
export function remainingSeconds(untilIso: string | undefined, nowMs: number): number {
  if (!untilIso) return 0;
  const t = Date.parse(untilIso);
  return Number.isNaN(t) ? 0 : Math.max(0, Math.ceil((t - nowMs) / 1000));
}

/** "mm:ss" cho đếm ngược (phút có thể quá 59 khi thời gian dài). */
export function formatMmSs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Giờ:phút theo giờ địa phương, ví dụ giờ mở khóa "14:32". */
export function formatHhMm(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Che email: giữ ký tự đầu phần tên và toàn bộ tên miền ("s***@email.com"). */
export function maskEmail(email: string): string {
  const e = email.trim();
  const at = e.lastIndexOf('@');
  if (at < 1) return e;
  return `${e.slice(0, 1)}***${e.slice(at)}`;
}

export interface PasswordRule {
  key: 'length' | 'mix' | 'recent';
  /** ok = đạt; todo = chưa đạt hoặc chưa kiểm tra được; fail = đã bị từ chối. */
  status: 'ok' | 'todo' | 'fail';
}

/**
 * Ba quy tắc hiển thị ở AUTH-06. "Khác mật khẩu gần đây" chỉ máy chủ/dịch vụ kiểm tra được:
 * `recentRejected` = mật khẩu vừa gõ đã bị từ chối vì trùng; còn lại coi là đạt khi hai quy tắc đầu đạt.
 */
export function passwordRules(pw: string, minLength: number, recentRejected: boolean): PasswordRule[] {
  const length = pw.length >= minLength;
  const mix = /[A-Za-z]/.test(pw) && /\d/.test(pw);
  return [
    { key: 'length', status: length ? 'ok' : 'todo' },
    { key: 'mix', status: mix ? 'ok' : 'todo' },
    { key: 'recent', status: recentRejected ? 'fail' : pw && length && mix ? 'ok' : 'todo' },
  ];
}

export const rulesPass = (rules: PasswordRule[]) => rules.every((r) => r.status === 'ok');

/** Lỗi hiện ở đâu: ô mã, ô mật khẩu mới, ô nhập lại, hoặc thông báo chung đầu màn. */
export type ErrorTarget = 'code' | 'password' | 'confirm' | 'banner';
export function resetErrorTarget(key: MessageKey): ErrorTarget {
  switch (key) {
    case 'auth.error.code_invalid':
      return 'code';
    case 'auth.error.weak':
    case 'auth.error.recent':
      return 'password';
    case 'auth.error.mismatch':
      return 'confirm';
    default:
      return 'banner';
  }
}
