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
}
export interface ForecastVm {
  startBalanceMinor: number;
  endBalanceMinor: number;
  points: { date: string; balanceMinor: number }[];
  weeks: ForecastWeek[];
  /** Mã giả định đã dùng (recurring | budget_remaining | avg_spend) để UI nêu rõ. */
  assumptions: string[];
  insufficientHistory: boolean;
  /** Ngày đầu tiên tổng số dư dự báo âm (nếu có). */
  totalNegativeFrom?: string;
  accountWarnings: { accountId: string; name: string; firstDate: string }[];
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
  const weeks: ForecastWeek[] = [];
  for (let i = 0; i < points.length; i += 7) {
    const chunk = points.slice(i, i + 7);
    weeks.push({
      startDate: chunk[0]!.date,
      endDate: chunk[chunk.length - 1]!.date,
      endBalanceMinor: chunk[chunk.length - 1]!.balanceMinor,
      minBalanceMinor: Math.min(...chunk.map((p) => p.balanceMinor)),
    });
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
      for (const w of r.negativeWarnings) accountWarnings.push({ ...w, name: a.name });
    }
  }
  return {
    startBalanceMinor,
    endBalanceMinor: points.length ? points[points.length - 1]!.balanceMinor : startBalanceMinor,
    points,
    weeks,
    assumptions: res.assumptions,
    insufficientHistory: res.insufficientHistory,
    totalNegativeFrom: points.find((p) => p.balanceMinor < 0)?.date,
    accountWarnings,
    foreignExcluded: active.length - base.length,
    hasAnySource: res.assumptions.length > 0,
  };
}
