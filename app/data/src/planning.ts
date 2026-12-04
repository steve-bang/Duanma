/**
 * Mục đích: dịch vụ ngân sách và mục tiêu (kiểm tra luật trước khi ghi qua kho dữ liệu).
 * Quy tắc liên quan: BUD-BR-002..016 (tháng lịch, trùng ngân sách tổng, danh mục chi), GOAL-BR-003..016,
 * GBR-012 (đóng góp không đổi số dư), xóa mềm.
 * Phụ thuộc: ./repos, ./services (Clock), @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import {
  assertNoDuplicateTotal,
  categoryOverlaps,
  contribute,
  DomainError,
  validateGoal,
  type Budget,
  type Goal,
  type ID,
} from '@pfm/domain';
import type { Repos } from './repos';
import type { Clock } from './services';

export interface BudgetInput {
  /** Có `id` thì sửa ngân sách đó, không thì tạo mới. */
  id?: ID;
  month: string;
  amountMinor: number;
  scope: 'total' | ID[];
}
export interface GoalInput {
  name: string;
  targetMinor: number;
  currentMinor?: number;
  targetDate?: string;
  milestonesPct?: number[];
}

export class PlanService {
  constructor(
    private readonly repos: Repos,
    private readonly cfg: AppConfig,
    private readonly clock: Clock,
    private readonly newId: () => ID,
  ) {}

  private today(): string {
    return this.clock.today?.() ?? this.clock.now().toISOString().slice(0, 10);
  }
  private nowIso(): string {
    return this.clock.now().toISOString();
  }

  /**
   * Tạo/sửa ngân sách tháng. Phạm vi danh mục phải là danh mục chi chưa lưu trữ; không trùng ngân sách tổng cùng tháng.
   * @returns ngân sách đã lưu và danh sách danh mục đang bị tính ở nhiều ngân sách cùng tháng (để UI cảnh báo, BUD-BR-013)
   */
  saveBudget(input: BudgetInput): { budget: Budget; overlaps: ID[] } {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(input.month))
      throw new DomainError('invalid_input', 'month');
    if (!Number.isInteger(input.amountMinor) || input.amountMinor <= 0)
      throw new DomainError('amount_zero');
    if (input.amountMinor > this.cfg.maxAmountMinor) throw new DomainError('amount_too_large');
    if (input.scope !== 'total') {
      if (input.scope.length === 0) throw new DomainError('category_missing');
      const cats = new Map(this.repos.listCategories().map((c) => [c.id, c]));
      for (const id of input.scope) {
        const c = cats.get(id);
        if (!c || c.archived || c.type !== 'expense') throw new DomainError('category_mismatch');
      }
    }
    const budget: Budget = {
      id: input.id ?? this.newId(),
      month: input.month,
      amountMinor: input.amountMinor,
      scope: input.scope,
    };
    return this.repos.atomic(() => {
      const others = this.repos.listBudgets();
      if (input.id && !others.some((b) => b.id === input.id))
        throw new DomainError('invalid_input', 'budget');
      assertNoDuplicateTotal(budget, others);
      this.repos.saveBudget(budget, this.nowIso());
      const all = [...others.filter((b) => b.id !== budget.id), budget];
      const overlaps = [...categoryOverlaps(all)]
        .filter(([, ids]) => ids.includes(budget.id))
        .map(([k]) => k.split('|')[1] ?? '');
      return { budget, overlaps };
    });
  }

  /** Xóa mềm ngân sách; giao dịch và số liệu báo cáo không đổi. */
  deleteBudget(id: ID): void {
    this.repos.softDeleteBudget(id, this.nowIso());
  }

  /** Tạo mục tiêu; mốc mặc định lấy từ cấu hình. Ngày mục tiêu (nếu có) không được ở quá khứ. */
  createGoal(input: GoalInput): Goal {
    const g: Goal = {
      id: this.newId(),
      name: input.name.trim(),
      targetMinor: input.targetMinor,
      currentMinor: input.currentMinor ?? 0,
      targetDate: input.targetDate,
      status: 'active',
      milestonesPct: input.milestonesPct ?? [...this.cfg.goalMilestonesPct],
    };
    validateGoal(g);
    if (g.targetDate && g.targetDate < this.today())
      throw new DomainError('future_date', 'target_date');
    if (g.currentMinor >= g.targetMinor) g.status = 'completed';
    this.repos.insertGoal(g, this.nowIso());
    return g;
  }

  /**
   * Ghi đóng góp vào mục tiêu (không đổi số dư tài khoản, GBR-012). Ngày không được ở tương lai.
   * @returns mục tiêu sau đóng góp (có thể đã chuyển Completed, GOAL-BR-010)
   */
  contribute(goalId: ID, amountMinor: number, date: string = this.today()): Goal {
    if (date > this.today()) throw new DomainError('future_date');
    if (amountMinor > this.cfg.maxAmountMinor) throw new DomainError('amount_too_large');
    return this.repos.atomic(() => {
      const g = this.repos.listGoals().find((x) => x.id === goalId);
      if (!g) throw new DomainError('invalid_input', 'goal');
      if (g.status === 'paused') throw new DomainError('invalid_input', 'paused goal');
      const next = contribute(g, amountMinor);
      this.repos.saveContribution(next, { goalId, date, amountMinor }, this.newId(), this.nowIso());
      return next;
    });
  }

  /**
   * Hủy một đóng góp đã ghi (đánh dấu hủy, lịch sử giữ nguyên): Current giảm tương ứng nhưng không âm;
   * mục tiêu đã Completed mà tụt dưới Target thì quay lại Active. Mục tiêu lưu trữ không sửa được.
   * Sửa số tiền = hủy rồi ghi lại.
   */
  voidContribution(contributionId: ID): Goal {
    return this.repos.atomic(() => {
      const c = this.repos.listContributions().find((x) => x.id === contributionId);
      if (!c) throw new DomainError('invalid_input', 'contribution');
      const g = this.repos.listGoals().find((x) => x.id === c.goalId);
      if (!g || g.status === 'archived') throw new DomainError('invalid_input', 'goal');
      const cur = Math.max(0, g.currentMinor - c.amountMinor);
      const next: Goal = {
        ...g,
        currentMinor: cur,
        status: g.status === 'completed' && cur < g.targetMinor ? 'active' : g.status,
      };
      this.repos.voidContribution(contributionId, next, this.nowIso());
      return next;
    });
  }

  /** Tạm dừng / tiếp tục / lưu trữ / khôi phục. Mục tiêu đã đạt vẫn là Completed khi tiếp tục. */
  setGoalStatus(goalId: ID, action: 'pause' | 'resume' | 'archive' | 'restore'): Goal {
    const g = this.repos.listGoals().find((x) => x.id === goalId);
    if (!g) throw new DomainError('invalid_input', 'goal');
    const reached = g.currentMinor >= g.targetMinor;
    const next: Goal['status'] =
      action === 'pause'
        ? 'paused'
        : action === 'archive'
          ? 'archived'
          : reached
            ? 'completed'
            : 'active';
    if (action === 'pause' && g.status !== 'active')
      throw new DomainError('invalid_input', 'status');
    if (action === 'resume' && g.status !== 'paused')
      throw new DomainError('invalid_input', 'status');
    if (action === 'restore' && g.status !== 'archived')
      throw new DomainError('invalid_input', 'status');
    this.repos.setGoalStatus(goalId, next, this.nowIso());
    return { ...g, status: next };
  }
}
