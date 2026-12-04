/**
 * Mục đích: chọn kênh gửi mã đặt lại mật khẩu từ môi trường chạy (phát triển / production) mà không sửa mã nguồn.
 * Quy tắc: có URL hợp lệ → `http` (production gửi email/OTP thật); không có URL: bản phát triển hoặc build thử nội bộ
 * (EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE=1) → `local` (hiện mã trên máy); còn lại → `off` (không gửi, không lộ mã).
 * Nhờ vậy build production quên cấu hình cũng KHÔNG lộ mã đặt lại mật khẩu.
 * Phụ thuộc: @pfm/data (isAllowedDeliveryUrl), @pfm/config (kiểu).
 */
import type { AppConfig } from '@pfm/config';
import { isAllowedDeliveryUrl } from '@pfm/data';

export interface DeliveryEnv {
  isDev: boolean;
  /** EXPO_PUBLIC_RESET_DELIVERY_URL */
  url?: string;
  /** EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE */
  allowLocal?: string;
}

export function resolveResetDelivery(
  env: DeliveryEnv,
  base: AppConfig['passwordReset']['delivery'],
): AppConfig['passwordReset']['delivery'] {
  const url = env.url?.trim();
  if (url && isAllowedDeliveryUrl(url)) return { ...base, mode: 'http', url };
  if (env.isDev || env.allowLocal === '1') return { ...base, mode: 'local', url: null };
  return { ...base, mode: 'off', url: null };
}
