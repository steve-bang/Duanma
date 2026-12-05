/**
 * Mục đích: số liệu phụ cho màn Mục tiêu (GOAL-01/02): số tháng còn lại tới hạn, số cần góp mỗi tháng, lọc theo trạng thái.
 * Quy tắc: GOAL-BR-016 (chỉ ước tính, ghi rõ giả định). Hàm thuần, không đoán khi thiếu hạn.
 */
import type { Goal } from '@pfm/domain';

/** Số tháng (làm tròn lên, tối thiểu 1) từ `today` tới `target`; null khi hạn đã qua hoặc là hôm nay. */
export function monthsUntil(today: string, target: string): number | null {
  if (target <= today) return null;
  const y = Number(target.slice(0, 4)) - Number(today.slice(0, 4));
  const m = Number(target.slice(5, 7)) - Number(today.slice(5, 7));
  const partial = Number(target.slice(8, 10)) > Number(today.slice(8, 10)) ? 1 : 0;
  return Math.max(1, y * 12 + m + partial);
}

/** Số cần góp mỗi tháng để kịp hạn (làm tròn lên); null khi không có hạn, hạn đã qua hoặc đã đủ tiền. */
export function monthlyNeeded(g: Pick<Goal, 'targetMinor' | 'currentMinor' | 'targetDate'>, today: string): number | null {
  const remaining = g.targetMinor - g.currentMinor;
  if (!g.targetDate || remaining <= 0) return null;
  const n = monthsUntil(today, g.targetDate);
  return n === null ? null : Math.ceil(remaining / n);
}

export type GoalTab = Goal['status'];
export const GOAL_TABS: GoalTab[] = ['active', 'paused', 'completed', 'archived'];
