/**
 * Mục đích: tiến độ mục tiêu tài chính, đóng góp, mốc, ước tính thời điểm đạt.
 * Quy tắc liên quan: GOAL-BR-003..016, GBR-012 (đóng góp không đổi số dư tài khoản).
 * Phụ thuộc: ./dates, ./errors, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { addMonthKey, diffDays, monthKey, monthRange, type ISODate } from './dates';
import { DomainError } from './errors';
import type { ID } from './types';

export type GoalStatus = 'active' | 'paused' | 'archived' | 'completed';
export interface Goal {
  id: ID;
  name: string;
  targetMinor: number;
  currentMinor: number;
  targetDate?: ISODate;
  status: GoalStatus;
  /** Mốc theo phần trăm (0..100), chỉ là điểm đánh dấu (GOAL-BR-014). */
  milestonesPct: number[];
}
export interface Contribution {
  /** Mã bản ghi (có khi đọc từ kho dữ liệu) để hủy đóng góp. */
  id?: ID;
  goalId: ID;
  date: ISODate;
  amountMinor: number;
}

/** Kiểm tra mục tiêu: Target > 0, Current >= 0. */
export function validateGoal(g: Pick<Goal, 'name' | 'targetMinor' | 'currentMinor'>): void {
  if (!g.name.trim()) throw new DomainError('invalid_input', 'name');
  if (!Number.isInteger(g.targetMinor) || g.targetMinor <= 0) throw new DomainError('amount_zero');
  if (!Number.isInteger(g.currentMinor) || g.currentMinor < 0)
    throw new DomainError('amount_negative');
}

/** Tiến độ hiển thị tối đa 100% nhưng phần vượt vẫn được báo (GOAL-BR-006). */
export function goalProgress(g: Goal): { pct: number; overMinor: number; reached: boolean } {
  const pct = Math.min(100, (g.currentMinor / g.targetMinor) * 100);
  return {
    pct,
    overMinor: Math.max(0, g.currentMinor - g.targetMinor),
    reached: g.currentMinor >= g.targetMinor,
  };
}

/**
 * Ghi nhận đóng góp: chỉ đổi Current của mục tiêu, KHÔNG đổi số dư tài khoản (GBR-012).
 * Đạt hoặc vượt Target thì chuyển Completed (GOAL-BR-010). Mục tiêu đã lưu trữ không nhận đóng góp.
 */
export function contribute(g: Goal, amountMinor: number): Goal {
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) throw new DomainError('amount_zero');
  if (g.status === 'archived') throw new DomainError('invalid_input', 'archived goal');
  const cur = g.currentMinor + amountMinor;
  return { ...g, currentMinor: cur, status: cur >= g.targetMinor ? 'completed' : g.status };
}

/** Các mốc phần trăm đã đạt. */
export function reachedMilestones(g: Goal): number[] {
  const { pct } = goalProgress(g);
  return g.milestonesPct.filter((m) => pct >= m).sort((a, b) => a - b);
}

export interface Projection {
  /** null khi không đủ dữ liệu (không đoán). */
  date: ISODate | null;
  assumption: { months: number; ratePerMonthMinor: number };
  onTrack: boolean | null;
}

/**
 * Ước tính ngày đạt mục tiêu từ tốc độ đóng góp `cfg.goalRateMonths` tháng gần nhất (GOAL-BR-016).
 * Luôn trả kèm giả định để UI ghi rõ; tốc độ 0 thì không ước tính.
 */
export function projectCompletion(
  g: Goal,
  contributions: Contribution[],
  today: ISODate,
  cfg: AppConfig,
): Projection {
  const n = cfg.goalRateMonths;
  const startKey = addMonthKey(monthKey(today), -(n - 1));
  const start = monthRange(startKey).start;
  const sum = contributions
    .filter((c) => c.goalId === g.id && c.date >= start && c.date <= today)
    .reduce((s, c) => s + c.amountMinor, 0);
  const rate = Math.round(sum / n);
  const assumption = { months: n, ratePerMonthMinor: rate };
  const remaining = g.targetMinor - g.currentMinor;
  if (remaining <= 0) return { date: today, assumption, onTrack: true };
  if (rate <= 0) return { date: null, assumption, onTrack: null };
  const monthsNeeded = Math.ceil(remaining / rate);
  const date = monthRange(addMonthKey(monthKey(today), monthsNeeded)).start;
  const onTrack = g.targetDate ? diffDays(date, g.targetDate) >= 0 : null;
  return { date, assumption, onTrack };
}
