/**
 * Mục đích: tìm tỷ giá và quy đổi tổng về tiền tệ gốc, ghi rõ phần thiếu hoặc lỗi thời.
 * Quy tắc liên quan: CUR-BR-003, CUR-BR-004, CUR-BR-007, GEC-010.
 * Phụ thuộc: ./money, ./dates, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { diffDays, type ISODate } from './dates';
import { convert, convertInverse, type FxRate, type Money } from './money';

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
  // Ngày hiệu lực mới nhất thắng; cùng ngày thì bản nhập SAU thắng (thứ tự trong `rates` là thứ tự nhập), để sửa tỷ giá nhập nhầm trong ngày có hiệu lực.
  let best: FxRate | undefined;
  for (const r of rates)
    if (r.from === from && r.to === to && r.asOf <= today && (!best || r.asOf >= best.asOf))
      best = r;
  return best;
}

/**
 * Gợi ý số tiền nhận khi chuyển giữa hai tài khoản khác tiền tệ, theo tỷ giá hiện có (qua tiền tệ gốc).
 * @returns số đơn vị nhỏ nhất của `to`, hoặc null nếu thiếu tỷ giá (người dùng tự nhập)
 */
export function suggestCrossAmount(
  minor: number,
  from: string,
  to: string,
  rates: FxRate[],
  today: ISODate,
  cfg: AppConfig,
): number | null {
  if (from === to) return minor;
  const base = cfg.baseCurrency;
  let inBase: number;
  if (from === base) inBase = minor;
  else {
    const r = findRate(rates, from, base, today);
    if (!r) return null;
    inBase = convert({ minor, currency: from }, r, cfg).minor;
  }
  if (to === base) return inBase;
  const rt = findRate(rates, to, base, today);
  if (!rt) return null;
  return convertInverse({ minor: inBase, currency: base }, rt, cfg).minor;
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
