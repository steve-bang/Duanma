/**
 * Mục đích: dựng số liệu cho Trang chủ và Báo cáo bằng công thức chung của domain (không tự tính lại).
 * Quy tắc liên quan: DASH-BR-001..010, GBR-013 (nhất quán), REP-BR-004/007, CUR-BR-007.
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import {
  addDays,
  allBalances,
  expenseByCategory,
  monthKey,
  monthRange,
  netWorth,
  summarize,
  type Account,
  type Category,
  type Asset,
  type FxNote,
  type FxRate,
  type ID,
  type Liability,
  type Txn,
} from '@pfm/domain';
import { t } from '@pfm/i18n';
import { formatDate } from './format';
import { describeTxn } from './txnRow';
import type { BudgetRow } from './planVm';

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

export interface RecentRow {
  id: ID;
  /** Chữ cái đầu của tiêu đề, vẽ trong ô tròn (không dùng màu làm tín hiệu duy nhất). */
  initial: string;
  title: string;
  meta: string;
  amountText: string;
  kind: 'income' | 'expense' | 'transfer' | 'neutral';
}

/** Nhãn ngày ngắn cho dòng giao dịch: Hôm nay, Hôm qua hoặc ngày đầy đủ. */
export function relativeDateLabel(date: string, today: string): string {
  if (date === today) return t('txn.date.today');
  if (date === addDays(today, -1)) return t('txn.date.yesterday');
  return formatDate(date);
}

/**
 * `count` giao dịch gần nhất (mới → cũ, cùng ngày thì theo thời điểm tạo), bỏ khoản phụ đi kèm (phí) và giao dịch đã xóa.
 * Tiêu đề: mô tả nếu có, nếu không thì phần đầu của dòng phụ (danh mục hoặc loại giao dịch).
 */
export function recentRows(
  txns: Txn[],
  accounts: Account[],
  categories: Category[],
  today: string,
  count: number,
  cfg: AppConfig,
): RecentRow[] {
  return txns
    .filter((x) => !x.feeOfId && !x.deletedAt)
    .sort((a, b) =>
      a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
    )
    .slice(0, Math.max(0, count))
    .map((x) => {
      const d = describeTxn(x, accounts, categories, cfg);
      const [head = '', ...rest] = d.subtitle.split(' · ');
      const title = x.description?.trim() || head;
      const where = x.type === 'transfer' ? d.subtitle : rest.join(' · ');
      return {
        id: x.id,
        initial: Array.from(title)[0]?.toUpperCase() ?? '?',
        title,
        meta: [relativeDateLabel(x.date, today), where].filter(Boolean).join(' · '),
        amountText: d.amountText,
        kind: d.kind,
      };
    });
}

export interface HomeBudgetVm {
  limitMinor: number;
  spentMinor: number;
  /** Còn lại; âm khi đã chi quá hạn mức. */
  remainingMinor: number;
  /** Phần trăm đã dùng (có thể > 100). */
  pct: number;
  level: BudgetRow['level'];
}

/** Tóm tắt ngân sách tổng của tháng cho Trang chủ; chưa đặt ngân sách tổng → null (ẩn thẻ, không bịa số). */
export function homeBudget(rows: BudgetRow[]): HomeBudgetVm | null {
  const r = rows.find((x) => x.scopeNames === null);
  if (!r) return null;
  return {
    limitMinor: r.budget.amountMinor,
    spentMinor: r.progress.actualMinor,
    remainingMinor: r.progress.remainingMinor,
    pct: Math.round(r.progress.usageRatio * 100),
    level: r.level,
  };
}
