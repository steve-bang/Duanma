/**
 * Mục đích: nhãn hiển thị cho mã loại lấy từ cấu hình (loại tài sản, loại khoản nợ, tần suất…); mã lạ hiện nguyên mã.
 * Quy tắc liên quan: AST-BR-003 / LIA-BR-003 (danh sách loại đọc từ cấu hình, có thể thêm mà không sửa mã).
 * Phụ thuộc: @pfm/i18n.
 */
import { hasKey, t } from '@pfm/i18n';

/** `prefix.code` có chuỗi thì dịch, không thì trả `code`. */
export function codeLabel(prefix: string, code: string): string {
  const k = `${prefix}.${code}`;
  return hasKey(k) ? t(k) : code;
}
