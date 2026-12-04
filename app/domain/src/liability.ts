/**
 * Mục đích: ước tính lịch trả nợ (tách gốc và lãi) và phương án tất toán.
 * Quy tắc liên quan: LIA-BR-015 (lịch là ước tính theo lãi suất đã nhập), LIA-BR-016 (chưa tính phí tất toán sớm).
 * Phụ thuộc: ./errors.
 * Giả định (xem DEVIATIONS): tài liệu chưa chốt phương pháp tính; hỗ trợ "niên kim" (trả đều) và
 * "gốc đều", mặc định niên kim.
 */
import { DomainError } from './errors';

export type ScheduleMethod = 'annuity' | 'equal_principal';
export interface ScheduleRow {
  n: number;
  principalMinor: number;
  interestMinor: number;
  balanceAfterMinor: number;
}

/**
 * Lịch trả nợ ước tính theo tháng.
 * @param outstandingMinor dư nợ hiện tại
 * @param annualRatePct lãi suất năm (%)
 * @param months số kỳ trả
 */
export function estimateSchedule(
  outstandingMinor: number,
  annualRatePct: number,
  months: number,
  method: ScheduleMethod = 'annuity',
): ScheduleRow[] {
  if (!Number.isInteger(months) || months < 1) throw new DomainError('invalid_input', 'months');
  if (annualRatePct < 0) throw new DomainError('invalid_input', 'rate');
  const r = annualRatePct / 100 / 12;
  const rows: ScheduleRow[] = [];
  let bal = outstandingMinor;
  const pmt =
    r === 0 ? outstandingMinor / months : (outstandingMinor * r) / (1 - Math.pow(1 + r, -months));
  for (let n = 1; n <= months; n++) {
    const interest = Math.round(bal * r);
    let principal =
      n === months
        ? bal
        : method === 'annuity'
          ? Math.round(pmt) - interest
          : Math.round(outstandingMinor / months);
    principal = Math.min(Math.max(principal, 0), bal);
    bal -= principal;
    rows.push({ n, principalMinor: principal, interestMinor: interest, balanceAfterMinor: bal });
  }
  return rows;
}

/**
 * Phương án tất toán: số kỳ để trả hết khi trả cố định mỗi tháng và tổng lãi ước tính.
 * Trả null nếu khoản trả không đủ bù lãi (không bao giờ hết nợ).
 */
export function payoffPlan(
  outstandingMinor: number,
  annualRatePct: number,
  monthlyPaymentMinor: number,
  maxMonths = 1200,
): { months: number; totalInterestMinor: number } | null {
  const r = annualRatePct / 100 / 12;
  let bal = outstandingMinor;
  let interestSum = 0;
  for (let n = 1; n <= maxMonths; n++) {
    const interest = Math.round(bal * r);
    if (monthlyPaymentMinor <= interest) return null;
    interestSum += interest;
    bal = bal + interest - monthlyPaymentMinor;
    if (bal <= 0) return { months: n, totalInterestMinor: interestSum };
  }
  return null;
}
