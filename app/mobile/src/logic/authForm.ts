/**
 * Mục đích: kiểm tra nhanh biểu mẫu đăng ký ở phía giao diện (logic thuần) trước khi gọi AuthService.
 * Quy tắc liên quan: AUTH-02 (Điều khoản phải được đồng ý), 4.9 (chính sách mật khẩu kiểm ở AuthService, không lặp lại ở đây).
 * Phụ thuộc: @pfm/i18n.
 */
import type { MessageKey } from '@pfm/i18n';

export interface RegisterForm {
  email: string;
  password: string;
  displayName: string;
  termsAccepted: boolean;
}

/** Lỗi biểu mẫu đăng ký, hoặc null nếu hợp lệ để gửi đi. Tên hiển thị là tùy chọn; độ dài do AuthService kiểm theo cấu hình. */
export function registerFormError(f: RegisterForm): MessageKey | null {
  if (!f.email.trim() || !f.password) return 'auth.error.invalid';
  if (!f.termsAccepted) return 'auth.error.terms';
  return null;
}

/** Nút "Tiếp tục" chỉ bật khi đủ email, mật khẩu và đã tích đồng ý Điều khoản. */
export const canSubmitRegister = (f: RegisterForm): boolean => registerFormError(f) === null;
