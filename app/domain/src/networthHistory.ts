/**
 * Mục đích: Net Worth tại các cuối tháng gần đây (lịch sử), dựng lại từ giao dịch, định giá tài sản và thay đổi dư nợ.
 * Quy tắc liên quan: NW-BR-010..012 (được âm; tài sản ngừng sở hữu không tính; nợ lưu trữ vẫn tính), CUR-BR-007.
 * Phụ thuộc: ./networth, ./dates, ./types, @pfm/config.
 * Giả định (DEVIATIONS D-35): tài sản đã ngừng sở hữu bị loại khỏi MỌI mốc lịch sử vì chưa lưu ngày bán;
 * tài khoản chỉ tính từ ngày tạo; tài sản/nợ chỉ tính từ bản ghi định giá/dư nợ đầu tiên.
 */
import type { AppConfig } from '@pfm/config';
import { monthKey, monthRange, type ISODate } from './dates';
import type { FxRate } from './money';
import { netWorth, type NetWorth } from './networth';
import type { Account, Asset, AssetValuation, Liability, LiabilityChange, Txn } from './types';

export interface NetWorthPoint {
  /** Tháng "YYYY-MM". */
  month: string;
  /** Ngày chốt: cuối tháng, hoặc hôm nay với tháng hiện tại. */
  asOf: ISODate;
  netWorth: NetWorth;
}

/** Lùi `n` tháng từ khóa tháng "YYYY-MM". */
function monthsBack(key: string, n: number): string {
  const [y, m] = key.split('-').map(Number) as [number, number];
  const t = y * 12 + (m - 1) - n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

/**
 * Net Worth cuối mỗi tháng trong `months` tháng gần nhất (cũ → mới), tháng cuối là tháng hiện tại tính tới hôm nay.
 * Không đổi dữ liệu đầu vào.
 */
export function netWorthHistory(
  input: {
    accounts: Account[];
    txns: Txn[];
    assets: Asset[];
    liabilities: Liability[];
    valuations: AssetValuation[];
    changes: LiabilityChange[];
    rates: FxRate[];
  },
  months: number,
  today: ISODate,
  cfg: AppConfig,
): NetWorthPoint[] {
  const cur = monthKey(today);
  const out: NetWorthPoint[] = [];
  for (let i = Math.max(1, months) - 1; i >= 0; i--) {
    const month = monthsBack(cur, i);
    const end = monthRange(month).end;
    const asOf = end > today ? today : end;
    const accounts = input.accounts.filter((a) => a.createdAt.slice(0, 10) <= asOf);
    const txns = input.txns.filter((t) => !t.deletedAt && t.date <= asOf);
    const assets: Asset[] = [];
    for (const a of input.assets) {
      if (!a.owned) continue;
      const v = latest(input.valuations.filter((x) => x.assetId === a.id && x.asOf <= asOf));
      if (v) assets.push({ ...a, valueMinor: v.valueMinor });
    }
    const liabilities: Liability[] = [];
    for (const l of input.liabilities) {
      const c = latest(input.changes.filter((x) => x.liabilityId === l.id && x.asOf <= asOf));
      if (c) liabilities.push({ ...l, outstandingMinor: c.outstandingMinor });
    }
    out.push({
      month,
      asOf,
      netWorth: netWorth(accounts, txns, assets, liabilities, input.rates, asOf, cfg),
    });
  }
  return out;
}

/** Bản ghi mới nhất theo `asOf`; cùng ngày thì bản đứng sau trong mảng (được ghi sau) thắng. */
function latest<T extends { asOf: ISODate }>(rows: T[]): T | undefined {
  let best: T | undefined;
  for (const r of rows) if (!best || r.asOf >= best.asOf) best = r;
  return best;
}
