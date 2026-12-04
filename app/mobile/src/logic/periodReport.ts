/**
 * Mục đích: Báo cáo theo kỳ (tháng/quý/năm) — thu/chi/ròng, so sánh kỳ trước, chi tiêu theo danh mục và dòng tiền theo từng tài khoản.
 * Quy tắc liên quan: REP-BR-004/007 (hoàn tiền trừ vào chi), REP-BR-006 (theo tài khoản giữ nguyên tiền tệ, không cộng khác tiền tệ),
 * chuyển tiền không là thu/chi, báo cáo theo ngày giao dịch, so sánh kỳ không chia cho 0.
 * Phụ thuộc: @pfm/domain.
 */
import type { AppConfig } from '@pfm/config';
import {
  addMonthKey, compareSummaries, expenseByCategory, flowByAccount, monthKey, monthRange, netWorth, summarize,
  type Account, type FxRate, type ID, type ISODate, type Txn,
} from '@pfm/domain';

export type PeriodKind = 'month' | 'quarter' | 'year';

/** Đưa một tháng "YYYY-MM" về tháng đầu của kỳ chứa nó (quý: 01/04/07/10; năm: 01). */
export function snapAnchor(kind: PeriodKind, month: string): string {
  const y = month.slice(0, 4);
  const m = Number(month.slice(5, 7));
  if (kind === 'month') return month;
  if (kind === 'year') return `${y}-01`;
  return `${y}-${String(Math.floor((m - 1) / 3) * 3 + 1).padStart(2, '0')}`;
}

const SPAN: Record<PeriodKind, number> = { month: 1, quarter: 3, year: 12 };

/** Khoảng ngày [đầu, cuối] của kỳ bắt đầu ở tháng `anchor`. */
export function periodRange(kind: PeriodKind, anchor: string): { start: string; end: string } {
  return { start: monthRange(anchor).start, end: monthRange(addMonthKey(anchor, SPAN[kind] - 1)).end };
}

/** Dịch kỳ `n` kỳ (âm = lùi). */
export const shiftPeriod = (kind: PeriodKind, anchor: string, n: number): string =>
  addMonthKey(anchor, n * SPAN[kind]);

/** Nhãn hiển thị: "MM/YYYY", "1/2026" (quý 1) hoặc "2026"; tiền tố Tháng/Quý/Năm do giao diện thêm. */
export function periodLabel(kind: PeriodKind, anchor: string): string {
  if (kind === 'month') return `${anchor.slice(5, 7)}/${anchor.slice(0, 4)}`;
  if (kind === 'year') return anchor.slice(0, 4);
  return `${Math.floor((Number(anchor.slice(5, 7)) - 1) / 3) + 1}/${anchor.slice(0, 4)}`;
}

/** Kỳ tiếp theo có bắt đầu sau tháng hiện tại không (không cho xem kỳ tương lai). */
export const isFuturePeriod = (anchor: string, thisMonth: string): boolean => anchor > thisMonth;

export interface AccountFlow {
  accountId: ID;
  currency: string;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

/**
 * Tách chi theo danh mục thành các danh mục dương (hiển thị) và phần hoàn tiền vượt chi (danh mục có tổng âm, ví dụ hoàn tiền ở tháng
 * sau tháng chi). `Chi ròng = tổng các danh mục dương − refundSurplusMinor`, nên bảng/biểu đồ luôn khớp với số "Tổng chi".
 */
function splitCategories(byCat: Map<ID, number>): {
  categories: { categoryId: ID; minor: number; pct: number }[];
  refundSurplusMinor: number;
} {
  const all = [...byCat];
  const cats = all.filter(([, v]) => v > 0);
  const total = cats.reduce((s, [, v]) => s + v, 0);
  return {
    categories: cats
      .sort((a, b) => b[1] - a[1])
      .map(([categoryId, minor]) => ({ categoryId, minor, pct: total ? (minor / total) * 100 : 0 })),
    refundSurplusMinor: -all.filter(([, v]) => v < 0).reduce((s, [, v]) => s + v, 0),
  };
}

export interface PeriodReport {
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  vsPrev: ReturnType<typeof compareSummaries>;
  prevHasData: boolean;
  categories: { categoryId: ID; minor: number; pct: number }[];
  /** Hoàn tiền vượt chi của các danh mục trong kỳ (≥ 0); chi ròng = tổng danh mục − số này. */
  refundSurplusMinor: number;
  /** Mỗi tài khoản có phát sinh trong kỳ; số tiền theo tiền tệ của tài khoản. */
  accountFlows: AccountFlow[];
}

export function buildPeriodReport(
  accounts: Account[], txns: Txn[], rates: FxRate[], kind: PeriodKind, anchor: string, today: string, cfg: AppConfig,
): PeriodReport {
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg };
  const range = periodRange(kind, anchor);
  const cur = summarize(txns, range, ctx);
  const prev = summarize(txns, periodRange(kind, shiftPeriod(kind, anchor, -1)), ctx);
  const split = splitCategories(expenseByCategory(txns, range, ctx));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const accountFlows: AccountFlow[] = [...flowByAccount(txns, range)]
    .flatMap(([accountId, f]) => {
      const a = byId.get(accountId);
      return a ? [{ accountId, currency: a.currency, ...f, netMinor: f.incomeMinor - f.expenseMinor }] : [];
    })
    .sort((x, y) => y.expenseMinor - x.expenseMinor);
  return {
    incomeMinor: cur.incomeMinor,
    expenseMinor: cur.expenseMinor,
    netMinor: cur.netMinor,
    vsPrev: compareSummaries(cur, prev),
    prevHasData: prev.incomeMinor !== 0 || prev.expenseMinor !== 0,
    ...split,
    accountFlows,
  };
}

// ---- Bộ lọc kỳ và tài khoản (REP-05), dùng chung cho các màn Báo cáo ----

export type ReportRangeKind = PeriodKind | 'custom';
export interface ReportFilter {
  kind: ReportRangeKind;
  /** Tháng đầu của kỳ (bỏ qua khi `custom`). */
  anchor: string;
  /** Khoảng ngày tùy chọn `YYYY-MM-DD` (chỉ khi `custom`). */
  from?: ISODate;
  to?: ISODate;
  /** Không có = tất cả tài khoản. */
  accountId?: ID;
}

export const defaultFilter = (thisMonth: string): ReportFilter => ({ kind: 'month', anchor: thisMonth });

/** Các lựa chọn nhanh ở sheet "Kỳ và bộ lọc". */
export type PeriodPreset = 'this_month' | 'last_month' | 'this_quarter' | 'this_year';
export function presetFilter(preset: PeriodPreset, thisMonth: string): Pick<ReportFilter, 'kind' | 'anchor'> {
  switch (preset) {
    case 'this_month':
      return { kind: 'month', anchor: thisMonth };
    case 'last_month':
      return { kind: 'month', anchor: addMonthKey(thisMonth, -1) };
    case 'this_quarter':
      return { kind: 'quarter', anchor: snapAnchor('quarter', thisMonth) };
    case 'this_year':
      return { kind: 'year', anchor: snapAnchor('year', thisMonth) };
  }
}

/** Lựa chọn nhanh đang khớp với bộ lọc (không khớp → null, ví dụ khoảng tùy chọn hoặc kỳ cũ). */
export function activePreset(f: Pick<ReportFilter, 'kind' | 'anchor'>, thisMonth: string): PeriodPreset | null {
  for (const p of ['this_month', 'last_month', 'this_quarter', 'this_year'] as const) {
    const x = presetFilter(p, thisMonth);
    if (x.kind === f.kind && x.anchor === f.anchor) return p;
  }
  return null;
}

/** Khoảng ngày của bộ lọc; khoảng tùy chọn thiếu đầu hoặc cuối coi như một ngày. */
export function filterRange(f: ReportFilter): { start: ISODate; end: ISODate } {
  if (f.kind !== 'custom') return periodRange(f.kind, f.anchor);
  const a = f.from ?? f.to ?? '1970-01-01';
  const b = f.to ?? f.from ?? a;
  return a <= b ? { start: a, end: b } : { start: b, end: a };
}

/** Kiểm tra khoảng tùy chọn: hợp lệ khi có đủ hai đầu, đầu <= cuối và không ở tương lai. */
export function validateCustomRange(from: ISODate | undefined, to: ISODate | undefined, today: ISODate): 'ok' | 'missing' | 'order' | 'future' {
  if (!from || !to) return 'missing';
  if (from > to) return 'order';
  if (to > today) return 'future';
  return 'ok';
}

/** Giao dịch liên quan tới một tài khoản (kể cả chuyển tiền đến/đi, để tính số dư); không chọn tài khoản → giữ nguyên. */
export function scopeToAccount(txns: Txn[], accountId?: ID): Txn[] {
  if (!accountId) return txns;
  return txns.filter((t) =>
    t.type === 'transfer' ? t.fromAccountId === accountId || t.toAccountId === accountId : t.accountId === accountId,
  );
}

export interface FilteredReport extends PeriodReport {
  /** Tiền tệ hiển thị: tiền tệ gốc, hoặc tiền tệ của tài khoản khi lọc một tài khoản ngoại tệ (REP-BR-006, không quy đổi). */
  currency: string;
  range: { start: ISODate; end: ISODate };
  /** Số dư các tài khoản được chọn tại cuối kỳ (hoặc hôm nay nếu kỳ chưa kết thúc) và số tài khoản. */
  endBalanceMinor: number;
  /** Số dư các tài khoản được chọn ngay trước đầu kỳ. */
  startBalanceMinor: number;
  /**
   * Phần biến động số dư KHÔNG nằm trong dòng tiền ròng: điều chỉnh số dư, chuyển khoản với tài khoản ngoài phạm vi
   * (đã lưu trữ hoặc không được chọn), chênh lệch chuyển khác tiền tệ. `đầu kỳ + ròng + khác = cuối kỳ` luôn đúng.
   */
  otherMinor: number;
  accountCount: number;
}

const displayCfg = (accounts: Account[], accountId: ID | undefined, cfg: AppConfig): { cfg: AppConfig; acc?: Account } => {
  const acc = accountId ? accounts.find((a) => a.id === accountId) : undefined;
  return { acc, cfg: acc && acc.currency !== cfg.baseCurrency ? { ...cfg, baseCurrency: acc.currency } : cfg };
};

export function buildFilteredReport(
  accounts: Account[], txns: Txn[], rates: FxRate[], f: ReportFilter, today: ISODate, cfg: AppConfig,
): FilteredReport {
  const { cfg: eff, acc } = displayCfg(accounts, f.accountId, cfg);
  const scoped = scopeToAccount(txns, f.accountId);
  const range = filterRange(f);
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg: eff };
  const selected = acc ? [acc] : accounts.filter((a) => !a.archived);
  const upTo = scoped.filter((t) => t.date <= range.end);
  const endBalanceMinor = netWorth(selected, upTo, [], [], rates, today, eff).cashMinor;
  const startBalanceMinor = netWorth(
    selected,
    scoped.filter((t) => t.date < range.start),
    [],
    [],
    rates,
    today,
    eff,
  ).cashMinor;
  const base =
    f.kind === 'custom'
      ? customReport(accounts, scoped, range, ctx)
      : buildPeriodReport(accounts, scoped, rates, f.kind, f.anchor, today, eff);
  return {
    ...base,
    currency: eff.baseCurrency,
    range,
    endBalanceMinor,
    startBalanceMinor,
    otherMinor: endBalanceMinor - startBalanceMinor - base.netMinor,
    accountCount: selected.length,
  };
}

/** Báo cáo cho khoảng ngày tùy chọn: không so sánh với kỳ trước (không có kỳ trước xác định). */
function customReport(
  accounts: Account[], txns: Txn[], range: { start: ISODate; end: ISODate }, ctx: Parameters<typeof summarize>[2],
): PeriodReport {
  const cur = summarize(txns, range, ctx);
  const split = splitCategories(expenseByCategory(txns, range, ctx));
  const byId = new Map(accounts.map((a) => [a.id, a]));
  return {
    incomeMinor: cur.incomeMinor,
    expenseMinor: cur.expenseMinor,
    netMinor: cur.netMinor,
    vsPrev: compareSummaries(cur, cur),
    prevHasData: false,
    ...split,
    accountFlows: [...flowByAccount(txns, range)].flatMap(([accountId, fl]) => {
      const a = byId.get(accountId);
      return a ? [{ accountId, currency: a.currency, ...fl, netMinor: fl.incomeMinor - fl.expenseMinor }] : [];
    }),
  };
}

export interface MonthFlow {
  month: string;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

/** Thu, chi và dòng tiền ròng của `count` tháng liền nhau kết thúc ở tháng của `today` (cũ → mới); theo bộ lọc tài khoản. */
export function monthlyFlows(
  accounts: Account[], txns: Txn[], rates: FxRate[], accountId: ID | undefined, count: number, today: ISODate, cfg: AppConfig,
): { currency: string; months: MonthFlow[] } {
  const { cfg: eff } = displayCfg(accounts, accountId, cfg);
  const scoped = scopeToAccount(txns, accountId);
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg: eff };
  const end = monthKey(today);
  const months: MonthFlow[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const month = addMonthKey(end, -i);
    const s = summarize(scoped, monthRange(month), ctx);
    months.push({ month, incomeMinor: s.incomeMinor, expenseMinor: s.expenseMinor, netMinor: s.netMinor });
  }
  return { currency: eff.baseCurrency, months };
}

/** Số tiền dạng "triệu" cho bảng và trục biểu đồ: 25000000 → "25,0"; 8450000 → "8,45" (tối đa 2 số lẻ, tối thiểu 1). */
export function formatMillions(minor: number, exponent: number): string {
  const v = minor / 10 ** (exponent + 6);
  const sign = v < 0 ? '−' : '';
  const abs = Math.abs(v);
  const two = abs.toFixed(2);
  const out = two.endsWith('0') ? abs.toFixed(1) : two;
  return `${sign}${out.replace('.', ',')}`;
}
