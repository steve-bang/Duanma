/**
 * Mục đích: dựng dữ liệu hiển thị Tài sản ròng, tài sản, khoản nợ và lịch trả nợ ước tính từ công thức domain.
 * Quy tắc liên quan: NW-BR-001..013, AST-BR-005/006, LIA-BR-012/015/016, GBR-013.
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { tf } from '@pfm/i18n';
import { codeLabel } from './labels';
import {
  estimateSchedule, netWorth, type NetWorthPoint, type Account, type Asset, type AssetValuation, type FxRate, type Liability,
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

export interface WealthBreakdown {
  accountCount: number;
  assetCount: number;
  /** Khoản nợ còn dư nợ (kể cả đã lưu trữ — vẫn nằm trong Tài sản ròng, NW-BR-012). */
  liabilityCount: number;
  negative: boolean;
}

/** Số lượng từng thành phần và cờ "Tài sản ròng âm" cho thẻ tổng (NW-01). */
export function wealthBreakdown(w: WealthVm, accounts: Account[]): WealthBreakdown {
  return {
    accountCount: accounts.filter((a) => !a.archived).length,
    assetCount: w.assets.owned.length,
    liabilityCount: w.liabilities.active.length + w.liabilities.archived.length,
    negative: w.nw.netWorthMinor < 0,
  };
}

export interface HistoryRow {
  month: string;
  /** "Cuối tháng 11/2026" hoặc, với tháng đang diễn ra, "Tháng 12/2026 (đến hôm nay)". */
  title: string;
  /** "Chụp ngày 30/11/2026". */
  snapshot: string;
  netWorthMinor: number;
}

/** Các mốc cuối tháng, mới nhất trước (NW-03). `monthEnd` cho biết tháng đã khép chưa. */
export function historyRows(points: NetWorthPoint[], today: string): HistoryRow[] {
  const mm = (m: string) => `${m.slice(5, 7)}/${m.slice(0, 4)}`;
  const date = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
  return [...points].reverse().map((p) => ({
    month: p.month,
    title: p.asOf === today && p.month === today.slice(0, 7)
      ? tf('wealth.history.month_now', { m: mm(p.month) })
      : tf('wealth.history.month_end', { m: mm(p.month) }),
    snapshot: tf('wealth.history.snapshot', { date: date(p.asOf) }),
    netWorthMinor: p.netWorth.netWorthMinor,
  }));
}

/** Nhãn chip khoảng thời gian: "6 tháng". */
export const rangeLabel = (n: number): string => tf('wealth.history.range_n', { n });

export interface TypeLook {
  icon: string;
  color: string;
}

/** Biểu tượng/màu của một loại tài sản hoặc khoản nợ theo cấu hình; loại chưa khai báo dùng biểu tượng dự phòng và màu đầu bảng màu. */
export function wealthTypeLook(kind: 'asset' | 'liability', code: string, cfg: AppConfig): TypeLook {
  return (
    cfg.wealthTypeStyle[kind][code] ?? {
      icon: cfg.categoryStyle.fallbackIcon,
      color: cfg.categoryStyle.colors[0] ?? '#5A6B82',
    }
  );
}

export interface AssetListRow {
  id: string;
  name: string;
  typeLabel: string;
  look: TypeLook;
  valueMinor: number;
  currency: string;
  owned: boolean;
}

/** Danh sách tài sản (AST-01): đang sở hữu trước, đã lưu trữ sau. */
export function assetListRows(w: WealthVm, cfg: AppConfig): AssetListRow[] {
  return [...w.assets.owned, ...w.assets.archived].map((a) => ({
    id: a.id,
    name: a.name,
    typeLabel: codeLabel('asset.type', a.type),
    look: wealthTypeLook('asset', a.type, cfg),
    valueMinor: a.valueMinor,
    currency: a.currency,
    owned: a.owned,
  }));
}

export interface LiabilityListRow {
  id: string;
  name: string;
  typeLabel: string;
  look: TypeLook;
  outstandingMinor: number;
  currency: string;
  /** Phần trăm gốc còn lại so với dư nợ ban đầu (0..100), làm tròn. */
  remainingPct: number;
  group: 'active' | 'archived' | 'settled';
}

/** Danh sách khoản nợ (LIA-01): đang nợ, rồi đã lưu trữ, rồi đã tất toán. */
export function liabilityListRows(w: WealthVm, cfg: AppConfig): LiabilityListRow[] {
  const out: LiabilityListRow[] = [];
  for (const group of ['active', 'archived', 'settled'] as const)
    for (const r of w.liabilities[group])
      out.push({
        id: r.liability.id,
        name: r.liability.name,
        typeLabel: codeLabel('liability.type', r.liability.type),
        look: wealthTypeLook('liability', r.liability.type, cfg),
        outstandingMinor: r.liability.outstandingMinor,
        currency: r.liability.currency,
        remainingPct: Math.round(Math.min(100, Math.max(0, 100 - r.paidPct))),
        group,
      });
  return out;
}

/**
 * Số tháng cho chip "Tất cả": từ tháng có dữ liệu sớm nhất tới tháng của `today`, tối thiểu 1, tối đa `max` (cấu hình).
 * `earliest` rỗng (chưa có dữ liệu) → 1.
 */
export function monthsSince(earliest: string | undefined, today: string, max: number): number {
  if (!earliest) return 1;
  const n = (Number(today.slice(0, 4)) - Number(earliest.slice(0, 4))) * 12 + (Number(today.slice(5, 7)) - Number(earliest.slice(5, 7))) + 1;
  return Math.min(Math.max(1, max), Math.max(1, n));
}

/** Ngày sớm nhất có dữ liệu tài chính (giao dịch, định giá tài sản, thay đổi nợ); undefined khi chưa có. */
export function earliestDate(dates: string[]): string | undefined {
  return dates.reduce<string | undefined>((a, d) => (a === undefined || d < a ? d : a), undefined);
}
