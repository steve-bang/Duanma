/**
 * Mục đích: định dạng và đọc số tiền, ngày hiển thị (không dùng Intl để chạy ổn định trên mọi máy).
 * Quy tắc liên quan: GBR-004 (số nguyên đơn vị nhỏ nhất), CUR-BR-001 (tiền tệ từ cấu hình).
 * Phụ thuộc: @pfm/config.
 */
import type { AppConfig } from '@pfm/config';

const group = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/**
 * Định dạng tiền: VND "1.234.567 ₫"; ngoại tệ "1.250,00 USD". Số âm có dấu trừ "−".
 * @param masked true = ẩn số (hiển thị chấm) khi người dùng bật ẩn số dư
 */
export function formatMoney(
  minor: number,
  currency: string,
  cfg: AppConfig,
  masked = false,
): string {
  const def = cfg.currencies.find((c) => c.code === currency);
  const exp = def?.exponent ?? 0;
  if (masked) return `••••• ${def?.symbol ?? currency}`;
  const neg = minor < 0;
  const abs = String(Math.abs(minor)).padStart(exp + 1, '0');
  const int = group(abs.slice(0, abs.length - exp));
  const frac = exp > 0 ? `,${abs.slice(abs.length - exp)}` : '';
  const suffix = currency === cfg.baseCurrency ? (def?.symbol ?? currency) : currency;
  return `${neg ? '−' : ''}${int}${frac} ${suffix}`;
}

/**
 * Đọc chuỗi người dùng gõ thành đơn vị nhỏ nhất. Chấp nhận dấu chấm ngăn nghìn; dấu phẩy là phần thập phân
 * (chỉ khi tiền tệ có phần thập phân). Trả null nếu rỗng hoặc không hợp lệ.
 */
export function parseAmountInput(text: string, exponent: number): number | null {
  const t = text.trim().replace(/\s/g, '');
  if (!t) return null;
  const m = /^(\d[\d.]*)(?:,(\d+))?$/.exec(t);
  if (!m) return null;
  const frac = m[2] ?? '';
  if (frac.length > exponent) return null;
  const digits = (m[1] ?? '').replace(/\./g, '') + frac.padEnd(exponent, '0');
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}

/** Hiển thị ngày "DD/MM/YYYY" từ chuỗi ISO. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Đọc ngày người dùng gõ "DD/MM/YYYY" (cho phép D/M/YYYY) → ISO "YYYY-MM-DD"; null nếu không phải ngày có thật.
 */
export function parseDateInput(text: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${y}-${p(mo)}-${p(d)}`;
}

/** Ngày hôm nay (YYYY-MM-DD) theo giờ địa phương của thiết bị, đúng quy tắc GEC-009 (lưu ngày, không lưu giờ). */
export function localToday(now: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
