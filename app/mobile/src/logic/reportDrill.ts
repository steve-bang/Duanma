/**
 * Mục đích: dựng danh sách giao dịch theo ngày cho màn "Giao dịch từ biểu đồ" (REP-06) và nhãn nhóm ngày — logic thuần.
 * Quy tắc liên quan: REP-BR-009 (hoàn tiền hiển thị dương và đã trừ vào tổng chi), REP-BR-003 (số liệu khớp biểu đồ).
 * Phụ thuộc: @pfm/domain.
 */
import type { ISODate, Txn } from '@pfm/domain';

/** Tổng chi ròng của danh sách (chi cộng, hoàn tiền trừ) và số giao dịch. */
export function drillTotals(txns: Txn[]): { netExpenseMinor: number; count: number; hasRefund: boolean } {
  let net = 0;
  let hasRefund = false;
  for (const t of txns) {
    if (t.type === 'expense') net += t.amountMinor;
    else if (t.type === 'refund') {
      net -= t.amountMinor;
      hasRefund = true;
    }
  }
  return { netExpenseMinor: net, count: txns.length, hasRefund };
}

/** Gom giao dịch (đã sắp mới → cũ) theo ngày, giữ thứ tự. */
export function groupByDate(txns: Txn[]): { date: ISODate; items: Txn[] }[] {
  const out: { date: ISODate; items: Txn[] }[] = [];
  for (const t of txns) {
    const last = out[out.length - 1];
    if (last && last.date === t.date) last.items.push(t);
    else out.push({ date: t.date, items: [t] });
  }
  return out;
}

/** Thứ trong tuần (0 = Chủ nhật) của ngày ISO, tính theo lịch (không phụ thuộc múi giờ máy). */
export function weekdayOf(iso: ISODate): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)).getUTCDay();
}

/** "DD/MM" của ngày ISO. */
export const dayMonth = (iso: ISODate): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
