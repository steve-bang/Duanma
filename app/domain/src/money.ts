/**
 * Mục đích: tiền tệ dạng số nguyên theo đơn vị nhỏ nhất (không dùng số thực), quy đổi tỷ giá chính xác.
 * Quy tắc liên quan: GBR-004, GBR-005, GEC-001..003, CUR-BR-004, CUR-BR-005.
 * Phụ thuộc: @pfm/config (danh sách tiền tệ, giới hạn).
 */
import type { AppConfig } from '@pfm/config';
import { DomainError } from './errors';

export interface Money {
  /** Số nguyên theo đơn vị nhỏ nhất của tiền tệ (VND: đồng; USD: cent). */
  minor: number;
  currency: string;
}

export interface FxRate {
  /** Tiền tệ nguồn (1 đơn vị `from` = `rate` đơn vị `to`). */
  from: string;
  to: string;
  /** Chuỗi thập phân, ví dụ "25380" hoặc "25380.5". */
  rate: string;
  /** Ngày hiệu lực (YYYY-MM-DD). */
  asOf: string;
  source: 'auto' | 'manual';
}

/** Tạo giá trị tiền; ném lỗi nếu không phải số nguyên an toàn. */
export function money(minor: number, currency: string): Money {
  if (!Number.isSafeInteger(minor)) throw new DomainError('amount_not_integer');
  return { minor, currency };
}

/** Số chữ số thập phân của tiền tệ; ném lỗi nếu tiền tệ chưa được hỗ trợ. */
export function exponentOf(currency: string, cfg: AppConfig): number {
  const c = cfg.currencies.find((x) => x.code === currency);
  if (!c) throw new DomainError('invalid_input', `unsupported currency ${currency}`);
  return c.exponent;
}

/**
 * Kiểm tra số tiền của giao dịch thu/chi/chuyển: > 0, nguyên, không vượt giới hạn.
 * @param strictPositive true = từ chối 0 (GEC-001); false = cho phép 0 (số dư).
 */
export function assertAmount(minor: number, cfg: AppConfig, strictPositive = true): void {
  if (!Number.isInteger(minor)) throw new DomainError('amount_not_integer');
  if (minor < 0) throw new DomainError('amount_negative');
  if (strictPositive && minor === 0) throw new DomainError('amount_zero');
  if (minor > cfg.maxAmountMinor) throw new DomainError('amount_too_large');
}

/** Cộng hai khoản cùng tiền tệ (không cộng trực tiếp tiền tệ khác nhau, CUR-BR-004). */
export function add(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new DomainError('currency_mismatch');
  return money(a.minor + b.minor, a.currency);
}

/** Trừ hai khoản cùng tiền tệ. */
export function sub(a: Money, b: Money): Money {
  if (a.currency !== b.currency) throw new DomainError('currency_mismatch');
  return money(a.minor - b.minor, a.currency);
}

/** Phân tích chuỗi thập phân dương thành phân số bigint [tử, mẫu]. */
function parseRate(rate: string): [bigint, bigint] {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(rate.trim());
  if (!m) throw new DomainError('invalid_input', `bad rate ${rate}`);
  const frac = m[2] ?? '';
  return [BigInt(m[1] + frac), 10n ** BigInt(frac.length)];
}

/**
 * Quy đổi NGƯỢC: `m` là tiền ở `rate.to`, trả về số tiền tương ứng ở `rate.from` (làm tròn nửa lên).
 * Ví dụ: 31.725.000 ₫ với tỷ giá USD→VND 25.380 ra 1.250,00 USD.
 */
export function convertInverse(m: Money, rate: FxRate, cfg: AppConfig): Money {
  if (rate.to !== m.currency) throw new DomainError('currency_mismatch');
  const [num, den] = parseRate(rate.rate);
  const eFrom = exponentOf(rate.from, cfg);
  const eTo = exponentOf(rate.to, cfg);
  const n = BigInt(m.minor) * den * 10n ** BigInt(eFrom);
  const d = num * 10n ** BigInt(eTo);
  const sign = n < 0n ? -1n : 1n;
  const abs = n < 0n ? -n : n;
  const q = (abs * 2n + d) / (d * 2n);
  return money(Number(sign * q), rate.from);
}

/**
 * Quy đổi tiền sang tiền tệ khác theo tỷ giá, làm tròn nửa lên (tránh sai số số thực).
 * Ví dụ: 1.250,00 USD × 25.380 = 31.725.000 ₫.
 */
export function convert(m: Money, rate: FxRate, cfg: AppConfig): Money {
  if (rate.from !== m.currency) throw new DomainError('currency_mismatch');
  const [num, den] = parseRate(rate.rate);
  const eFrom = exponentOf(rate.from, cfg);
  const eTo = exponentOf(rate.to, cfg);
  const n = BigInt(m.minor) * num * 10n ** BigInt(eTo);
  const d = den * 10n ** BigInt(eFrom);
  const sign = n < 0n ? -1n : 1n;
  const abs = n < 0n ? -n : n;
  const q = (abs * 2n + d) / (d * 2n);
  return money(Number(sign * q), rate.to);
}
