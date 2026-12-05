/**
 * Mục đích: dựng dữ liệu màn Dự báo từ công thức domain `forecastAccount` (không tự tính lại công thức).
 * Quy tắc liên quan: FCS-BR-001 (luôn là ước tính), FCS-BR-002 (tầm nhìn từ cấu hình), FCS-BR-003 (giả định nêu rõ),
 * FCS-BR-004 (thiếu lịch sử thì không dùng chi tiêu trung bình), FCS-BR-005 (cảnh báo số dư âm), FCS-BR-006.
 * Phụ thuộc: @pfm/domain, @pfm/config, ./planVm.
 * Giả định (DEVIATIONS D-33): tổng dự báo chỉ gộp tài khoản tiền tệ gốc; ngân sách còn lại và chi tiêu
 * trung bình áp cho tổng (không nhân lên theo từng tài khoản); cảnh báo âm theo từng tài khoản chỉ dựa trên
 * các khoản định kỳ đã biết.
 */
import type { AppConfig } from '@pfm/config';
import {
  addDays,
  allBalances,
  diffDays,
  dueDates,
  forecastAccount,
  summarize,
  type Account,
  type Budget,
  type Category,
  type FxRate,
  type Occurrence,
  type RecurringRule,
  type Txn,
} from '@pfm/domain';
import { buildBudgetRows } from './planVm';

export interface ForecastOptions {
  horizonDays: number;
  recurring: boolean;
  budget: boolean;
  avgSpend: boolean;
}
export interface ForecastWeek {
  startDate: string;
  endDate: string;
  endBalanceMinor: number;
  minBalanceMinor: number;
  /** Thu/chi dự kiến trong tuần (thu = khoản định kỳ đã biết; chi = phần còn lại để khớp số dư cuối tuần). */
  incomeMinor: number;
  expenseMinor: number;
}
export interface AccountWarning {
  accountId: string;
  name: string;
  firstDate: string;
  /** Số dư hiện tại của tài khoản. */
  balanceMinor: number;
  /** Khoản đến hạn trong ngày số dư âm (tên + số tiền có dấu); undefined nếu không xác định được. */
  due?: { name: string; amountMinor: number };
  /** Số dư dự kiến sau khoản đến hạn đó. */
  afterMinor: number;
  currency: string;
}
export interface KnownItem {
  date: string;
  name: string;
  /** Có dấu: chi âm, thu dương. */
  amountMinor: number;
}
export interface ForecastVm {
  startBalanceMinor: number;
  endBalanceMinor: number;
  points: { date: string; balanceMinor: number }[];
  /** Số dư thực tế các ngày trước và gồm hôm nay (vẽ nét liền); rỗng nếu chưa có dữ liệu. */
  history: { date: string; balanceMinor: number }[];
  /** Tổng thu/chi dự kiến trong tầm nhìn. */
  incomeMinor: number;
  expenseMinor: number;
  /** Các khoản định kỳ đã biết (kể cả đang chờ xác nhận) trong tầm nhìn, theo ngày. */
  known: KnownItem[];
  /** Chi tiêu thường ngày dự kiến mỗi ngày (0 nếu không dùng). */
  variablePerDayMinor: number;
  weeks: ForecastWeek[];
  /** Mã giả định đã dùng (recurring | budget_remaining | avg_spend) để UI nêu rõ. */
  assumptions: string[];
  insufficientHistory: boolean;
  /** Ngày đầu tiên tổng số dư dự báo âm (nếu có). */
  totalNegativeFrom?: string;
  accountWarnings: AccountWarning[];
  /** Số ngày có giao dịch (tối đa theo cấu hình) — để hiện tiến độ "đã có x/N ngày" khi chưa đủ dữ liệu. */
  historyDays: number;
  /** Số ngày tối thiểu để dùng chi tiêu trung bình (cấu hình). */
  minHistoryDays: number;
  /** Số tài khoản ngoại tệ không nằm trong tổng. */
  foreignExcluded: number;
  hasAnySource: boolean;
}

/** Cấu hình tầm nhìn mặc định: phần tử đầu của danh sách trong cấu hình. */
export function defaultOptions(cfg: AppConfig): ForecastOptions {
  return {
    horizonDays: cfg.forecastHorizonDays[0] ?? 30,
    recurring: true,
    budget: false,
    avgSpend: true,
  };
}

/**
 * Dựng dự báo tổng cho các tài khoản tiền tệ gốc đang dùng.
 * @param today ngày hôm nay (theo múi giờ người dùng)
 */
export function buildForecast(
  input: {
    accounts: Account[];
    txns: Txn[];
    rules: RecurringRule[];
    budgets: Budget[];
    categories: Category[];
    rates: FxRate[];
    /** Các lần định kỳ đã sinh (để tính các lần đang chờ xác nhận); bỏ trống = coi như không có. */
    occurrences?: Occurrence[];
  },
  opts: ForecastOptions,
  today: string,
  cfg: AppConfig,
): ForecastVm {
  const active = input.accounts.filter((a) => !a.archived);
  const base = active.filter((a) => a.currency === cfg.baseCurrency);
  const baseIds = new Set(base.map((a) => a.id));
  const bal = allBalances(input.accounts, input.txns);
  const startBalanceMinor = base.reduce((s, a) => s + (bal.get(a.id) ?? 0), 0);
  const horizonEnd = addDays(today, opts.horizonDays);

  // Lịch sử: số ngày từ giao dịch sớm nhất (tài khoản gốc) tới hôm nay, tối đa theo cửa sổ cấu hình.
  const mine = input.txns.filter(
    (x) =>
      !x.deletedAt && baseIds.has(x.type === 'transfer' ? x.fromAccountId : x.accountId),
  );
  const earliest = mine.reduce<string | undefined>((m, x) => (!m || x.date < m ? x.date : m), undefined);
  const historyDays = earliest ? Math.max(0, diffDays(earliest, today)) : 0;
  const windowDays = Math.max(1, Math.min(cfg.forecastHistoryWindowDays, historyDays));
  const ctx = {
    accounts: new Map(input.accounts.map((a) => [a.id, a])),
    rates: input.rates,
    today,
    cfg,
  };
  // Chi tiêu trung bình chỉ gồm khoản chi LINH HOẠT: khoản chi sinh từ quy tắc định kỳ đang hoạt động đã được dự báo riêng
  // (nguồn "định kỳ"), tính thêm vào trung bình sẽ bị cộng hai lần.
  const activeRuleIds = new Set(input.rules.filter((r) => r.status === 'active').map((r) => r.id));
  const flexible = opts.recurring
    ? mine.filter((x) => !(x.recurringRuleId && activeRuleIds.has(x.recurringRuleId)))
    : mine;
  const spent = summarize(flexible, { start: addDays(today, -windowDays + 1), end: today }, ctx);

  const rows = buildBudgetRows(input.budgets, today.slice(0, 7), input.accounts, input.categories, input.txns, input.rates, today, cfg);
  const totalBudget = rows.find((r) => r.scopeNames === null);

  // Tài khoản tổng hợp: gom quy tắc định kỳ của các tài khoản gốc về một tài khoản giả.
  const pooled = { ...(base[0] ?? ({} as Account)), id: '__total__', allowNegative: true } as Account;
  const pooledRules = input.rules
    .filter((r) => baseIds.has(r.accountId))
    .map((r) => ({ ...r, accountId: '__total__' }));
  // Lần định kỳ đã đến hạn nhưng đang chờ xác nhận: chưa nằm trong số dư, dự kiến ghi vào ngày đầu của dự báo.
  const pendingBy = new Map<string, number>();
  for (const o of input.occurrences ?? [])
    if (o.status === 'pending' && o.dueDate <= today && baseIds.has(o.snapshot.accountId))
      pendingBy.set(
        o.snapshot.accountId,
        (pendingBy.get(o.snapshot.accountId) ?? 0) +
          (o.snapshot.kind === 'expense' ? -o.snapshot.amountMinor : o.snapshot.amountMinor),
      );
  const pendingTotal = [...pendingBy.values()].reduce((x, y) => x + y, 0);
  const res = forecastAccount(
    pooled,
    startBalanceMinor,
    pooledRules,
    {
      recurring: opts.recurring,
      pendingRecurringMinor: pendingTotal,
      budgetRemainingMinor: opts.budget && totalBudget ? Math.max(0, totalBudget.progress.remainingMinor) : undefined,
      avgDailySpendMinor: opts.avgSpend ? Math.round(spent.expenseMinor / windowDays) : undefined,
      historyDays,
    },
    today,
    horizonEnd,
    cfg,
  );

  const points = res.points.map((p) => ({ date: p.date, balanceMinor: p.balanceMinor }));
  // Khoản định kỳ đã biết (kể cả lần đang chờ xác nhận, dự kiến ghi vào ngày mai) → thu/chi theo ngày.
  const known: KnownItem[] = [];
  if (opts.recurring) {
    for (const r of pooledRules)
      if (r.status === 'active')
        for (const d of dueDates(r, today, horizonEnd))
          known.push({ date: d, name: r.name, amountMinor: r.kind === 'expense' ? -r.amountMinor : r.amountMinor });
    for (const o of input.occurrences ?? [])
      if (o.status === 'pending' && o.dueDate <= today && baseIds.has(o.snapshot.accountId))
        known.push({ date: addDays(today, 1), name: o.snapshot.name, amountMinor: o.snapshot.kind === 'expense' ? -o.snapshot.amountMinor : o.snapshot.amountMinor });
  }
  known.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name)));
  const incomeOn = (from: string, to: string) =>
    known.filter((k) => k.amountMinor > 0 && k.date >= from && k.date <= to).reduce((s, k) => s + k.amountMinor, 0);
  const endBalanceMinor = points.length ? points[points.length - 1]!.balanceMinor : startBalanceMinor;
  const weeks: ForecastWeek[] = [];
  let prev = startBalanceMinor;
  for (let i = 0; i < points.length; i += 7) {
    const chunk = points.slice(i, i + 7);
    const startDate = chunk[0]!.date;
    const endDate = chunk[chunk.length - 1]!.date;
    const endBal = chunk[chunk.length - 1]!.balanceMinor;
    const incomeMinor = incomeOn(startDate, endDate);
    weeks.push({
      startDate,
      endDate,
      endBalanceMinor: endBal,
      minBalanceMinor: Math.min(...chunk.map((p) => p.balanceMinor)),
      incomeMinor,
      // Số dư cuối = số dư đầu + thu − chi nên chi = đầu + thu − cuối.
      expenseMinor: Math.max(0, prev + incomeMinor - endBal),
    });
    prev = endBal;
  }
  const incomeTotal = incomeOn(addDays(today, 1), horizonEnd);
  const expenseTotal = Math.max(0, startBalanceMinor + incomeTotal - endBalanceMinor);
  // Số dư thực tế các ngày trước hôm nay: tính lại từ giao dịch tới từng ngày (chỉ tài khoản tiền tệ gốc).
  const history: ForecastVm['history'] = [];
  if (mine.length > 0) {
    for (let k = cfg.forecastChartHistoryDays; k >= 0; k--) {
      const day = addDays(today, -k);
      const b = allBalances(base, input.txns.filter((x) => x.date <= day));
      history.push({ date: day, balanceMinor: base.reduce((s, a) => s + (b.get(a.id) ?? 0), 0) });
    }
  }

  const accountWarnings: ForecastVm['accountWarnings'] = [];
  if (opts.recurring) {
    for (const a of base) {
      const r = forecastAccount(
        a,
        bal.get(a.id) ?? 0,
        input.rules,
        { recurring: true, pendingRecurringMinor: pendingBy.get(a.id) ?? 0 },
        today,
        horizonEnd,
        cfg,
      );
      for (const w of r.negativeWarnings) {
        const due = input.rules
          .filter((x) => x.status === 'active' && x.accountId === a.id && dueDates(x, today, w.firstDate).includes(w.firstDate))
          .map((x) => ({ name: x.name, amountMinor: x.kind === 'expense' ? -x.amountMinor : x.amountMinor }))
          .sort((p, q) => p.amountMinor - q.amountMinor)[0];
        accountWarnings.push({
          ...w,
          name: a.name,
          balanceMinor: bal.get(a.id) ?? 0,
          due,
          afterMinor: r.points.find((p) => p.date === w.firstDate)?.balanceMinor ?? 0,
          currency: a.currency,
        });
      }
    }
  }
  return {
    startBalanceMinor,
    endBalanceMinor,
    points,
    history,
    incomeMinor: incomeTotal,
    expenseMinor: expenseTotal,
    known,
    variablePerDayMinor: res.variablePerDayMinor,
    weeks,
    assumptions: res.assumptions,
    insufficientHistory: res.insufficientHistory,
    totalNegativeFrom: points.find((p) => p.balanceMinor < 0)?.date,
    accountWarnings,
    historyDays,
    minHistoryDays: cfg.forecastMinHistoryDays,
    foreignExcluded: active.length - base.length,
    hasAnySource: res.assumptions.length > 0,
  };
}
