/**
 * Mục đích: ánh xạ lỗi đăng nhập/đăng ký của domain sang khóa chuỗi i18n.
 * Quy tắc liên quan: 4.9 (không lộ email tồn tại), D-11 (chính sách mật khẩu).
 * Phụ thuộc: @pfm/domain, @pfm/i18n.
 */
import { LoginRejected } from '@pfm/data';
import { DomainError } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';

/** Lỗi bất kỳ → khóa chuỗi hiển thị; lỗi lạ → lỗi chung. */
export function authErrorKey(e: unknown): MessageKey {
  if (e instanceof DomainError) {
    if (e.message.includes('weak_password')) return 'auth.error.weak';
    if (e.message.includes('password_recent')) return 'auth.error.recent';
    if (e.message.includes('code_expired')) return 'auth.error.code_expired';
    if (e.message.includes('too_many')) return 'auth.error.too_many';
    if (e.message.includes('too_soon')) return 'auth.error.too_soon';
    if (e.message.includes('code_invalid')) return 'auth.error.code_invalid';
    if (e.message.includes('name_too_long')) return 'auth.error.name';
    if (e.message.includes('email_taken')) return 'auth.error.taken';
    if (e.message.includes('email')) return 'auth.error.email';
    return 'auth.error.invalid';
  }
  return 'state.error.title';
}

/** Lỗi domain khi lưu giao dịch → khóa chuỗi (mã lỗi trùng `error.<code>`); thiếu khóa → lỗi chung. */
export function domainErrorKey(e: unknown, has: (k: string) => boolean): MessageKey {
  if (e instanceof DomainError && has(`error.${e.code}`)) return `error.${e.code}` as MessageKey;
  return 'state.error.title';
}

/**
 * Lỗi của thao tác nhạy cảm cần nhập lại mật khẩu (mở khóa, đổi mật khẩu, xóa tài khoản):
 * sai mật khẩu, đang khóa tạm, chủ nhóm phải chuyển quyền; còn lại dùng bảng lỗi chung.
 */
export function reauthErrorKey(e: unknown): MessageKey {
  if (e instanceof LoginRejected)
    return e.lockedUntil ? 'password.error.locked' : 'password.error.current';
  if (e instanceof DomainError && e.code === 'permission_denied')
    return e.message.includes('owner_transfer') ? 'delete.error.owner' : 'password.error.current';
  return e instanceof DomainError ? authErrorKey(e) : 'state.error.title';
}
