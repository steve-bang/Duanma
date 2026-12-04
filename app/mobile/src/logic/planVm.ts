/**
 * Mục đích: dựng dữ liệu hiển thị cho Ngân sách và Mục tiêu từ công thức domain (không tự tính lại).
 * Quy tắc liên quan: BUD-BR-011 (vượt ngân sách vẫn hiển thị > 100%), BUD-BR-016 (ngưỡng từ cấu hình),
 * GOAL-BR-006/014/016 (tối đa 100% nhưng báo phần vượt; mốc chỉ đánh dấu; ước tính kèm giả định), GBR-013.
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import {
  budgetProgress, goalProgress, projectCompletion, reachedMilestones, type Account, type Budget,
  type BudgetProgress, type Category, type Contribution, type FxRate, type Goal, type Projection, type Txn,
} from '@pfm/domain';

export type BudgetLevel = 'ok' | 'warn' | 'reached' | 'over';
export interface BudgetRow {
  budget: Budget;
  /** Tên hiển thị của phạm vi: danh sách tên danh mục, hoặc null nếu là ngân sách tổng. */
  scopeNames: string[] | null;
  progress: BudgetProgress;
  /** ok < ngưỡng thấp nhất; warn >= ngưỡng thấp nhất; reached = chạm ngưỡng cao nhất nhưng chưa vượt; over = đã chi quá hạn mức. */
  level: BudgetLevel;
}

/** Danh sách ngân sách của một tháng kèm tiến độ; ngân sách tổng đứng đầu. */
export function buildBudgetRows(
  budgets: Budget[], month: string, accounts: Account[], categories: Category[], txns: Txn[],
  rates: FxRate[], today: string, cfg: AppConfig,
): BudgetRow[] {
  const ctx = { accounts: new Map(accounts.map((a) => [a.id, a])), rates, today, cfg };
  const lo = Math.min(...cfg.budgetWarnThresholds);
  const hi = Math.max(...cfg.budgetWarnThresholds);
  return budgets
    .filter((b) => b.month === month)
    .map((budget) => {
      const progress = budgetProgress(budget, txns, ctx, cfg);
      const level: BudgetLevel = levelOf(progress, lo, hi);
      const scopeNames = budget.scope === 'total' ? null : budget.scope.map((id) => categories.find((c) => c.id === id)?.name ?? '');
      return { budget, scopeNames, progress, level };
    })
    .sort((a, b) => Number(b.budget.scope === 'total') - Number(a.budget.scope === 'total'));
}

/** Mức cảnh báo: chỉ "vượt" khi đã chi quá hạn mức; đúng bằng hạn mức là "đã dùng hết". */
export function levelOf(p: Pick<BudgetProgress, 'usageRatio' | 'overMinor'>, lo: number, hi: number): BudgetLevel {
  if (p.overMinor > 0) return 'over';
  if (p.usageRatio >= hi) return 'reached';
  return p.usageRatio >= lo ? 'warn' : 'ok';
}

/** Ngân sách cần chú ý (từ mức "gần chạm" trở lên), cao nhất trước. */
export function budgetAlerts(rows: BudgetRow[]): BudgetRow[] {
  return rows.filter((r) => r.level !== 'ok').sort((a, b) => b.progress.usageRatio - a.progress.usageRatio);
}

/** Ngân sách vừa chạm thêm ngưỡng mới giữa hai lần tính (ví dụ sau khi lưu một khoản chi); ngân sách mới xuất hiện tính từ 0. */
export function newlyCrossed(before: BudgetRow[], after: BudgetRow[]): BudgetRow[] {
  const was = new Map(before.map((r) => [r.budget.id, r.progress.crossed.length]));
  return after.filter((r) => r.progress.crossed.length > (was.get(r.budget.id) ?? 0));
}

export interface GoalRow {
  goal: Goal;
  pct: number;
  overMinor: number;
  milestones: { pct: number; reached: boolean }[];
  /** Ước tính khi đang hoạt động; luôn kèm giả định để UI ghi rõ (GOAL-BR-016). */
  projection: Projection | null;
}

/** Danh sách mục tiêu: đang hoạt động/tạm dừng/hoàn thành trước, lưu trữ sau cùng. */
export function buildGoalRows(goals: Goal[], contributions: Contribution[], today: string, cfg: AppConfig): GoalRow[] {
  const order = { active: 0, paused: 1, completed: 2, archived: 3 } as const;
  return [...goals]
    .sort((a, b) => order[a.status] - order[b.status])
    .map((goal) => {
      const { pct, overMinor } = goalProgress(goal);
      const done = new Set(reachedMilestones(goal));
      return {
        goal, pct, overMinor,
        milestones: [...goal.milestonesPct].sort((x, y) => x - y).map((m) => ({ pct: m, reached: done.has(m) })),
        projection: goal.status === 'active' ? projectCompletion(goal, contributions, today, cfg) : null,
      };
    });
}
