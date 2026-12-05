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

/** Kết quả đọc số tiền: số đơn vị nhỏ nhất, hoặc lý do không đọc được. */
export type AmountParse =
  | { ok: true; minor: number }
  | { ok: false; reason: 'empty' | 'format' | 'overflow' };

/**
 * Đọc số tiền người dùng gõ. Dấu chấm chỉ là phân tách hàng nghìn (đúng nhóm 3 chữ số), dấu phẩy là thập phân.
 * Có hậu tố cấu hình (ví dụ "50k", "1,5tr") thì nhân theo hậu tố và cả "." lẫn "," là dấu thập phân.
 * @param suffixes hậu tố → hệ số (khóa viết thường); bỏ trống thì không nhận hậu tố
 */
export function parseAmountText(
  text: string,
  exponent: number,
  suffixes: Record<string, number> = {},
): AmountParse {
  const raw = text.trim().replace(/\s/g, '').toLowerCase();
  if (!raw) return { ok: false, reason: 'empty' };
  let mant = raw;
  let mult = 1;
  const sfx = Object.keys(suffixes)
    .sort((x, y) => y.length - x.length)
    .find((k) => raw.length > k.length && raw.endsWith(k.toLowerCase()));
  if (sfx) {
    mant = raw.slice(0, raw.length - sfx.length);
    mult = suffixes[sfx] ?? 1;
  }
  const m = sfx
    ? /^(\d+)(?:[.,](\d+))?$/.exec(mant)
    : /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/.exec(mant);
  if (!m) return { ok: false, reason: 'format' };
  const int = (m[1] ?? '').replace(/\./g, '');
  const frac = m[2] ?? '';
  const scaled = BigInt(int + frac) * BigInt(mult) * 10n ** BigInt(exponent);
  const div = 10n ** BigInt(frac.length);
  if (scaled % div !== 0n) return { ok: false, reason: 'format' }; // lẻ hơn đơn vị nhỏ nhất
  const n = Number(scaled / div);
  return Number.isSafeInteger(n) ? { ok: true, minor: n } : { ok: false, reason: 'overflow' };
}

/** Như `parseAmountText` nhưng chỉ trả số (hoặc null) — cho nơi không cần phân biệt lý do. */
export function parseAmountInput(
  text: string,
  exponent: number,
  suffixes: Record<string, number> = amountSuffixes,
): number | null {
  const r = parseAmountText(text, exponent, suffixes);
  return r.ok ? r.minor : null;
}

/** Như `parseAmountInput` nhưng chấp nhận dấu âm đứng đầu ("-5.000.000" hoặc "−5.000.000") — cho số dư của tài khoản cho phép âm. */
export function parseSignedAmountInput(
  text: string,
  exponent: number,
  suffixes: Record<string, number> = amountSuffixes,
): number | null {
  const s = text.trim();
  const neg = /^[-−]/.test(s);
  const v = parseAmountInput(neg ? s.slice(1) : s, exponent, suffixes);
  return v === null ? null : neg && v !== 0 ? -v : v;
}

/** Số đơn vị nhỏ nhất → chuỗi nhập lại được ("1.500.000" hoặc "1.250,50"). */
export function amountToText(minor: number, exponent: number): string {
  const digits = String(minor).padStart(exponent + 1, '0');
  const int = digits.slice(0, digits.length - exponent).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return exponent > 0 ? `${int},${digits.slice(digits.length - exponent)}` : int;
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
  if (appTimeZone) {
    try {
      // 'en-CA' cho ra YYYY-MM-DD theo múi giờ cấu hình, không phụ thuộc múi giờ của thiết bị.
      const s = new Intl.DateTimeFormat('en-CA', {
        timeZone: appTimeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now);
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    } catch {
      /* múi giờ không hợp lệ hoặc thiết bị thiếu Intl → dùng giờ máy */
    }
  }
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

let amountSuffixes: Record<string, number> = {};
/** Đặt các hậu tố số tiền (k, tr, tỷ…) từ cấu hình để MỌI ô nhập tiền hiểu giống nhau, không chỉ màn Thêm giao dịch. */
export function configureAmountSuffixes(sfx: Record<string, number> | undefined): void {
  amountSuffixes = sfx ?? {};
}

let appTimeZone: string | undefined;
/** Đặt múi giờ ứng dụng (từ cấu hình) cho `localToday`; bỏ trống = giờ của thiết bị. */
export function configureTimeZone(tz: string | undefined): void {
  appTimeZone = tz || undefined;
}
