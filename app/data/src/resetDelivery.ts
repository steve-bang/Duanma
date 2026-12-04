/**
 * Mục đích: kênh gửi mã đặt lại mật khẩu (AUTH-05) tách khỏi AuthService để đổi môi trường chỉ bằng cấu hình.
 * Chế độ (`passwordReset.delivery.mode`): `local` (phát triển: mã hiện ngay trên máy), `http` (production: gửi tới dịch vụ email/OTP),
 * `off` (không gửi, không lộ mã — an toàn mặc định khi thiếu cấu hình).
 * Hợp đồng HTTP: POST JSON { email, code, expiresAt, ttlMinutes } → mã 2xx là đã nhận. Dịch vụ tự xác thực/giới hạn tần suất phía nó;
 * ứng dụng KHÔNG chứa khóa bí mật nào.
 * Giới hạn: mã vẫn do thiết bị sinh và kiểm tra; khi có backend sở hữu bước xác minh thì thay bằng cổng gọi server (đổi tại đây).
 * Phụ thuộc: @pfm/config (kiểu).
 */
import type { AppConfig } from '@pfm/config';

export interface ResetMessage {
  email: string;
  code: string;
  expiresAt: string;
  ttlMinutes: number;
}
export interface ResetCodeSender {
  /** true: mã được hiển thị trên máy (chỉ môi trường phát triển). */
  readonly revealsCode: boolean;
  send(m: ResetMessage): Promise<void>;
}
type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number }>;

const unavailable = (): ResetCodeSender => ({
  revealsCode: false,
  send: () => Promise.reject(new Error('reset_delivery_unavailable')),
});

/** https bắt buộc, trừ localhost khi phát triển. */
export function isAllowedDeliveryUrl(url: string): boolean {
  return (
    /^https:\/\/[^\s/]+/i.test(url) ||
    /^http:\/\/(localhost|127\.0\.0\.1|10\.0\.2\.2)(:\d+)?(\/|$)/i.test(url)
  );
}

/**
 * Dựng bộ gửi theo cấu hình.
 * @param fetchImpl hàm fetch (mặc định fetch toàn cục) — tiêm được khi test
 */
export function createResetSender(
  cfg: AppConfig,
  fetchImpl: FetchLike = (u, i) => fetch(u, i),
): ResetCodeSender {
  const d = cfg.passwordReset.delivery;
  if (d.mode === 'local') return { revealsCode: true, send: async () => undefined };
  if (d.mode !== 'http' || !d.url || !isAllowedDeliveryUrl(d.url)) return unavailable();
  const url = d.url;
  return {
    revealsCode: false,
    async send(m) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), d.timeoutMs);
      try {
        const r = await fetchImpl(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(m),
          signal: ctl.signal,
        });
        if (!r.ok) throw new Error(`reset_delivery_${r.status}`);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
