/**
 * Mục đích: tính toán nhỏ cho biểu mẫu quy tắc định kỳ — chọn "vào ngày N" của tháng và số dư sau khi ghi (logic thuần).
 * Quy tắc: REC-BR-002 (neo theo ngày bắt đầu; tháng thiếu ngày thì ghi vào ngày cuối tháng).
 */
import { daysInMonth, parseDate } from '@pfm/domain';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Ngày bắt đầu sớm nhất không trước `today` mà có đúng ngày `day` của tháng (tháng không đủ ngày thì bỏ qua tháng đó,
 * vì quy tắc phải neo vào một ngày có thật). `day` ngoài 1..31 được kẹp lại.
 */
export function startForDay(today: string, day: number): string {
  const d = Math.min(31, Math.max(1, Math.round(day)));
  const t = parseDate(today);
  let y = t.y;
  let m = t.m;
  for (let k = 0; k < 24; k++) {
    if (daysInMonth(y, m) >= d && (k > 0 || d >= t.day)) return `${y}-${pad(m)}-${pad(d)}`;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return today;
}

/** Số dư sau khi ghi một khoản chi (âm) hoặc thu (dương). */
export function balanceAfter(balanceMinor: number, kind: 'expense' | 'income', amountMinor: number): number {
  return kind === 'expense' ? balanceMinor - amountMinor : balanceMinor + amountMinor;
}
