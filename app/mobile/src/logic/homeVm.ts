/**
 * Mục đích: dựng số liệu cho Trang chủ và Báo cáo bằng công thức chung của domain (không tự tính lại).
 * Quy tắc liên quan: DASH-BR-001..010, GBR-013 (nhất quán), REP-BR-004/007, CUR-BR-007.
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import {
  allBalances,
  expenseByCategory,
  monthKey,
  monthRange,
  netWorth,
  summarize,
  type Account,
  type Asset,
  type FxNote,
  type FxRate,
  type ID,
  type Liability,
  type Txn,
} from '@pfm/domain';

export interface HomeVm {
  accounts: { account: Account; balanceMinor: number }[];
  totalBalanceMinor: number;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  netWorthMinor: number;
  notes: FxNote[];
}

/** Số liệu Trang chủ cho tháng của `today`; chỉ tính tài khoản chưa lưu trữ vào danh sách, nhưng Net Worth gồm cả tài khoản lưu trữ còn số dư. */
export function buildHome(
  accounts: Account[],
  txns: Txn[],
  assets: Asset[],
  liabilities: Liability[],
  rates: FxRate[],
  today: string,
  cfg: AppConfig,
): HomeVm {
  const bal = allBalances(accounts, txns);
  const active = accounts.filter((a) => !a.archived);
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg };
  const s = summarize(txns, monthRange(monthKey(today)), ctx);
  const nw = netWorth(accounts, txns, assets, liabilities, rates, today, cfg);
  // Tổng số dư tài khoản đang hoạt động, quy đổi về tiền tệ gốc.
  const cashActive = netWorth(active, txns, [], [], rates, today, cfg);
  const notes = [...cashActive.notes];
  for (const n of [...s.notes, ...nw.notes])
    if (!notes.some((x) => x.currency === n.currency && x.reason === n.reason)) notes.push(n);
  return {
    accounts: active.map((a) => ({ account: a, balanceMinor: bal.get(a.id) ?? 0 })),
    totalBalanceMinor: cashActive.cashMinor,
    incomeMinor: s.incomeMinor,
    expenseMinor: s.expenseMinor,
    netMinor: s.netMinor,
    netWorthMinor: nw.netWorthMinor,
    notes,
  };
}

/** Chi tiêu ròng theo danh mục trong tháng, sắp xếp giảm dần, kèm tỷ lệ phần trăm. */
export function buildCategoryBreakdown(
  accounts: Account[],
  txns: Txn[],
  rates: FxRate[],
  month: string,
  today: string,
  cfg: AppConfig,
): { categoryId: ID; minor: number; pct: number }[] {
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg };
  const m = [...expenseByCategory(txns, monthRange(month), ctx)].filter(([, v]) => v > 0);
  const total = m.reduce((s, [, v]) => s + v, 0);
  return m
    .sort((a, b) => b[1] - a[1])
    .map(([categoryId, minor]) => ({ categoryId, minor, pct: total ? (minor / total) * 100 : 0 }));
}
