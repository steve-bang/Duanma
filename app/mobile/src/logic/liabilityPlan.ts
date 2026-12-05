/**
 * Mục đích: số liệu cho màn Lịch trả nợ (LIA-11) và Phương án tất toán (LIA-12): ngày từng kỳ, tổng lãi, so sánh trả thêm mỗi tháng.
 * Quy tắc: LIA-BR-015/016 (chỉ là ước tính theo lãi suất đã nhập, chưa tính phí tất toán sớm). Hàm thuần.
 */
import { addMonthsAnchored, estimateSchedule, parseDate, payoffPlan, type ScheduleRow } from '@pfm/domain';

/** Ngày của kỳ thứ n (n ≥ 1): mỗi tháng vào ngày `anchor` (ngày đến hạn đã nhập, nếu không có thì ngày của hôm nay); kỳ 1 là lần tới sau hôm nay. */
export function periodDate(today: string, dueDate: string | undefined, n: number): string {
  const anchor = parseDate(dueDate ?? today).day;
  let d = addMonthsAnchored(today, 0, anchor);
  if (d <= today) d = addMonthsAnchored(today, 1, anchor);
  return addMonthsAnchored(d, n - 1, anchor);
}

export const sumInterest = (rows: ScheduleRow[]): number => rows.reduce((s, r) => s + r.interestMinor, 0);

export interface PayoffCompare {
  /** Giữ lịch hiện tại. */
  keep: { months: number; totalInterestMinor: number; endDate: string };
  /** Số trả mỗi tháng của lịch hiện tại (niên kim, kỳ đầu). */
  paymentMinor: number;
  /** Trả thêm; null khi khoản trả không đủ bù lãi. */
  extra: {
    months: number;
    totalInterestMinor: number;
    endDate: string;
    savedInterestMinor: number;
    /** Phí tất toán sớm = % người dùng nhập × số trả thêm (0 khi chưa nhập %). */
    feeMinor: number;
    /** Lãi tiết kiệm trừ phí (có thể âm: trả thêm không có lợi). */
    netSavedMinor: number;
  } | null;
}

/**
 * So sánh giữ lịch hiện tại với trả thêm `extraMinor` mỗi tháng.
 * @returns null khi thiếu lãi suất, dư nợ <= 0 hoặc số kỳ sai.
 */
export function comparePayoff(
  outstandingMinor: number,
  annualRatePct: number | undefined,
  months: number,
  extraMinor: number,
  today: string,
  dueDate?: string,
  earlyFeePct?: number,
): PayoffCompare | null {
  if (annualRatePct === undefined || outstandingMinor <= 0) return null;
  if (!Number.isInteger(months) || months < 1 || months > 600 || extraMinor < 0) return null;
  const rows = estimateSchedule(outstandingMinor, annualRatePct, months);
  const first = rows[0];
  if (!first) return null;
  const keepInterest = sumInterest(rows);
  const payment = first.principalMinor + first.interestMinor;
  const plan = extraMinor > 0 ? payoffPlan(outstandingMinor, annualRatePct, payment + extraMinor) : null;
  return {
    keep: { months, totalInterestMinor: keepInterest, endDate: periodDate(today, dueDate, months) },
    paymentMinor: payment,
    extra: plan
      ? (() => {
          const saved = Math.max(0, keepInterest - plan.totalInterestMinor);
          const prepaid = Math.min(extraMinor * plan.months, outstandingMinor);
          const fee = earlyFeePct && earlyFeePct > 0 ? Math.round((prepaid * earlyFeePct) / 100) : 0;
          return {
            months: plan.months,
            totalInterestMinor: plan.totalInterestMinor,
            endDate: periodDate(today, dueDate, plan.months),
            savedInterestMinor: saved,
            feeMinor: fee,
            netSavedMinor: saved - fee,
          };
        })()
      : null,
  };
}
