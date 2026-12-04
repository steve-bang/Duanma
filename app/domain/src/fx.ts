/**
 * Mục đích: tìm tỷ giá và quy đổi tổng về tiền tệ gốc, ghi rõ phần thiếu hoặc lỗi thời.
 * Quy tắc liên quan: CUR-BR-003, CUR-BR-004, CUR-BR-007, GEC-010.
 * Phụ thuộc: ./money, ./dates, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { diffDays, type ISODate } from './dates';
import { convert, type FxRate, type Money } from './money';

export interface FxNote {
  currency: string;
  reason: 'missing_rate' | 'stale_rate';
}

/** Tỷ giá mới nhất có hiệu lực (asOf <= today) cho cặp tiền tệ; không có thì undefined. */
export function findRate(
  rates: FxRate[],
  from: string,
  to: string,
  today: ISODate,
): FxRate | undefined {
  return rates
    .filter((r) => r.from === from && r.to === to && r.asOf <= today)
    .sort((a, b) => (a.asOf < b.asOf ? 1 : -1))[0];
}

/** Tỷ giá nhập tay giữ đến khi người dùng đổi, nên không bao giờ coi là lỗi thời (CUR-BR-003). */
export function isStale(rate: FxRate, today: ISODate, cfg: AppConfig): boolean {
  return rate.source === 'auto' && diffDays(rate.asOf, today) > cfg.fxStaleAfterDays;
}

/**
 * Tổng hợp nhiều khoản tiền về tiền tệ gốc.
 * Khoản thiếu tỷ giá bị loại khỏi tổng và ghi vào `notes` (không hiển thị như đầy đủ).
 */
export function sumInBase(
  items: Money[],
  rates: FxRate[],
  today: ISODate,
  cfg: AppConfig,
): { totalMinor: number; notes: FxNote[] } {
  const base = cfg.baseCurrency;
  const notes = new Map<string, FxNote>();
  let total = 0;
  for (const m of items) {
    if (m.currency === base) {
      total += m.minor;
      continue;
    }
    const r = findRate(rates, m.currency, base, today);
    if (!r) {
      notes.set(m.currency, { currency: m.currency, reason: 'missing_rate' });
      continue;
    }
    if (isStale(r, today, cfg) && !notes.has(m.currency))
      notes.set(m.currency, { currency: m.currency, reason: 'stale_rate' });
    total += convert(m, r, cfg).minor;
  }
  return { totalMinor: total, notes: [...notes.values()] };
}
