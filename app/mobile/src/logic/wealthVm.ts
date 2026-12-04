/**
 * Mục đích: dựng dữ liệu hiển thị Tài sản ròng, tài sản, khoản nợ và lịch trả nợ ước tính từ công thức domain.
 * Quy tắc liên quan: NW-BR-001..013, AST-BR-005/006, LIA-BR-012/015/016, GBR-013.
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import {
  estimateSchedule, netWorth, type Account, type Asset, type AssetValuation, type FxRate, type Liability,
  type LiabilityChange, type NetWorth, type ScheduleRow, type Txn,
} from '@pfm/domain';

export interface WealthVm {
  nw: NetWorth;
  assets: { owned: Asset[]; archived: Asset[] };
  liabilities: { active: LiabilityRow[]; archived: LiabilityRow[]; settled: LiabilityRow[] };
}
export interface LiabilityRow {
  liability: Liability;
  /** Dư nợ ban đầu (bản ghi lịch sử đầu tiên); thiếu thì dùng dư nợ hiện tại. */
  initialMinor: number;
  /** Phần trăm gốc đã giảm so với dư nợ ban đầu (0..100); không âm. */
  paidPct: number;
}

/** Tổng hợp trang Tài sản ròng. Khoản nợ lưu trữ vẫn nằm trong Net Worth (NW-BR-012) nhưng tách nhóm hiển thị. */
export function buildWealth(
  accounts: Account[], txns: Txn[], assets: Asset[], liabilities: Liability[], changes: LiabilityChange[],
  rates: FxRate[], today: string, cfg: AppConfig,
): WealthVm {
  const row = (l: Liability): LiabilityRow => {
    const first = changes.find((c) => c.liabilityId === l.id && c.kind === 'initial');
    const initialMinor = Math.max(first?.outstandingMinor ?? l.outstandingMinor, l.outstandingMinor);
    return { liability: l, initialMinor, paidPct: initialMinor > 0 ? Math.max(0, ((initialMinor - l.outstandingMinor) / initialMinor) * 100) : 0 };
  };
  const rows = liabilities.map(row);
  return {
    nw: netWorth(accounts, txns, assets, liabilities, rates, today, cfg),
    assets: { owned: assets.filter((a) => a.owned), archived: assets.filter((a) => !a.owned) },
    liabilities: {
      active: rows.filter((r) => r.liability.status === 'active' && !r.liability.archived),
      archived: rows.filter((r) => r.liability.status === 'active' && r.liability.archived),
      settled: rows.filter((r) => r.liability.status === 'settled'),
    },
  };
}

/** Lịch sử định giá mới nhất trước. */
export const valuationHistory = (v: AssetValuation[]): AssetValuation[] => [...v].reverse();

/** Lịch sử dư nợ mới nhất trước. */
export const changeHistory = (c: LiabilityChange[]): LiabilityChange[] => [...c].reverse();

/**
 * Lịch trả nợ ước tính. Chỉ ước tính khi có lãi suất đã nhập (LIA-BR-015); null nếu thiếu lãi suất hoặc số kỳ sai.
 */
export function buildSchedule(l: Liability, months: number): ScheduleRow[] | null {
  if (l.annualRatePct === undefined || l.outstandingMinor <= 0) return null;
  if (!Number.isInteger(months) || months < 1 || months > 600) return null;
  return estimateSchedule(l.outstandingMinor, l.annualRatePct, months);
}
