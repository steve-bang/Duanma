/**
 * Mục đích: dự báo dòng tiền và số dư theo ngày (ước tính, nêu rõ giả định), cảnh báo số dư âm.
 * Quy tắc liên quan: FCS-BR-001..006, CUR-BR-004.
 * Phụ thuộc: ./recurring, ./dates, ./ledger, ./types, @pfm/config.
 * Giả định (xem DEVIATIONS): khi bật cả "ngân sách còn lại" và "chi tiêu trung bình" cho khoản chi
 * linh hoạt thì lấy mức LỚN HƠN mỗi ngày (thận trọng) để không cộng trùng.
 */
import type { AppConfig } from '@pfm/config';
import { addDays, daysInMonth, diffDays, monthKey, parseDate, type ISODate } from './dates';
import { dueDates, type RecurringRule } from './recurring';
import type { Account, ID } from './types';

export interface ForecastSources {
  recurring: boolean;
  /** Phần ngân sách còn lại của tháng, phân đều các ngày còn lại. */
  budgetRemainingMinor?: number;
  /** Chi tiêu trung bình mỗi ngày từ lịch sử (cần đủ dữ liệu, FCS-BR-004). */
  avgDailySpendMinor?: number;
  historyDays?: number;
  /**
   * Tổng ròng (có dấu) các lần định kỳ ĐÃ đến hạn nhưng chưa được ghi (đang chờ xác nhận): dự kiến sẽ ghi ngay ngày đầu của dự báo,
   * vì chưa nằm trong số dư hiện tại. Chỉ áp khi `recurring` bật.
   */
  pendingRecurringMinor?: number;
}

export interface ForecastPoint {
  date: ISODate;
  /** Luôn true: dự báo là ước tính (FCS-BR-001). */
  projected: true;
  balanceMinor: number;
}
export interface ForecastResult {
  points: ForecastPoint[];
  /** Giả định đã dùng, để UI nêu rõ. */
  assumptions: string[];
  insufficientHistory: boolean;
  /** Ngày đầu tiên số dư âm cho từng tài khoản không cho phép âm (FCS-BR-005). */
  negativeWarnings: { accountId: ID; firstDate: ISODate }[];
  /** Chi tiêu thường ngày dự kiến (đơn vị nhỏ nhất/ngày) đã dùng trong dự báo; 0 nếu không dùng nguồn nào. */
  variablePerDayMinor: number;
}

/**
 * Dự báo số dư của MỘT tài khoản từ ngày mai tới `horizonEnd`.
 * Chuyển khoản không có trong nguồn dự báo nên không ảnh hưởng dòng tiền ròng (FCS-BR-006).
 */
export function forecastAccount(
  account: Account,
  currentBalanceMinor: number,
  rules: RecurringRule[],
  src: ForecastSources,
  today: ISODate,
  horizonEnd: ISODate,
  cfg: AppConfig,
): ForecastResult {
  const assumptions: string[] = [];
  const daily = new Map<ISODate, number>();
  const bump = (d: ISODate, v: number) => daily.set(d, (daily.get(d) ?? 0) + v);

  if (src.recurring) {
    assumptions.push('recurring');
    if (src.pendingRecurringMinor) bump(addDays(today, 1), src.pendingRecurringMinor);
    for (const r of rules) {
      if (r.status !== 'active' || r.accountId !== account.id) continue;
      for (const d of dueDates(r, today, horizonEnd))
        bump(d, r.kind === 'expense' ? -r.amountMinor : r.amountMinor);
    }
  }

  const insufficientHistory =
    src.avgDailySpendMinor !== undefined && (src.historyDays ?? 0) < cfg.forecastMinHistoryDays;
  let variablePerDay = 0;
  if (src.budgetRemainingMinor !== undefined) {
    const p = parseDate(today);
    const left = Math.max(1, daysInMonth(p.y, p.m) - p.day);
    variablePerDay = Math.max(0, Math.round(src.budgetRemainingMinor / left));
    assumptions.push('budget_remaining');
  }
  if (src.avgDailySpendMinor !== undefined && !insufficientHistory) {
    variablePerDay = Math.max(variablePerDay, src.avgDailySpendMinor);
    assumptions.push('avg_spend');
  }

  const points: ForecastPoint[] = [];
  let bal = currentBalanceMinor;
  const n = diffDays(today, horizonEnd);
  const monthEndOf = (d: ISODate) => {
    const p = parseDate(d);
    return `${monthKey(d)}-${String(daysInMonth(p.y, p.m)).padStart(2, '0')}`;
  };
  for (let i = 1; i <= n; i++) {
    const d = addDays(today, i);
    bal += daily.get(d) ?? 0;
    // Ngân sách còn lại chỉ phân bổ trong tháng hiện tại.
    if (
      variablePerDay > 0 &&
      (src.avgDailySpendMinor === undefined || insufficientHistory ? d <= monthEndOf(today) : true)
    ) {
      bal -= variablePerDay;
    }
    points.push({ date: d, projected: true, balanceMinor: bal });
  }
  const negativeWarnings: ForecastResult['negativeWarnings'] = [];
  if (!account.allowNegative) {
    const neg = points.find((p) => p.balanceMinor < 0);
    if (neg) negativeWarnings.push({ accountId: account.id, firstDate: neg.date });
  }
  return {
    points,
    assumptions,
    insufficientHistory,
    negativeWarnings,
    variablePerDayMinor: variablePerDay,
  };
}
