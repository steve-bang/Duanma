/**
 * Mục đích: dựng Báo cáo một tháng + so sánh với tháng liền trước, dùng công thức chung của domain.
 * Quy tắc liên quan: REP-BR-004/007 (hoàn tiền trừ chi tiêu ròng), REP-BR so sánh kỳ, GBR-013.
 * Phụ thuộc: @pfm/domain, ./homeVm.
 */
import type { AppConfig } from '@pfm/config';
import {
  addMonthKey, compareSummaries, monthRange, summarize, type Account, type FxRate, type Txn,
} from '@pfm/domain';
import { buildCategoryBreakdown } from './homeVm';

export interface ReportVm {
  month: string;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
  /** pct = null khi tháng trước bằng 0 (không chia cho 0). */
  vsPrev: ReturnType<typeof compareSummaries>;
  prevHasData: boolean;
  categories: ReturnType<typeof buildCategoryBreakdown>;
}

/** Tháng "YYYY-MM" sau khi dịch `n` tháng. */
export const shiftMonth = (month: string, n: number): string => addMonthKey(month, n);

/** Nhãn "MM/YYYY". */
export const monthLabel = (month: string): string => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

export function buildReport(
  accounts: Account[], txns: Txn[], rates: FxRate[], month: string, today: string, cfg: AppConfig,
): ReportVm {
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg };
  const cur = summarize(txns, monthRange(month), ctx);
  const prevMonth = shiftMonth(month, -1);
  const prev = summarize(txns, monthRange(prevMonth), ctx);
  return {
    month, incomeMinor: cur.incomeMinor, expenseMinor: cur.expenseMinor, netMinor: cur.netMinor,
    vsPrev: compareSummaries(cur, prev),
    prevHasData: prev.incomeMinor !== 0 || prev.expenseMinor !== 0,
    categories: buildCategoryBreakdown(accounts, txns, rates, month, today, cfg),
  };
}
