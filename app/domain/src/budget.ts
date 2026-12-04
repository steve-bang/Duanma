/**
 * Mục đích: tiến độ ngân sách tháng, cảnh báo ngưỡng, kiểm tra trùng phạm vi.
 * Quy tắc liên quan: BUD-BR-002..016.
 * Phụ thuộc: ./reports, ./dates, ./errors, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { monthRange } from './dates';
import type { FxNote } from './fx';
import { DomainError } from './errors';
import { expenseByCategory, summarize, type ReportCtx } from './reports';
import type { ID, Txn } from './types';

export interface Budget {
  id: ID;
  /** Tháng lịch "YYYY-MM" (BUD-BR-002). */
  month: string;
  amountMinor: number;
  /** 'total' = toàn bộ chi tiêu; hoặc danh sách danh mục. */
  scope: 'total' | ID[];
}

export interface BudgetProgress {
  actualMinor: number;
  remainingMinor: number;
  /** Tỷ lệ sử dụng, có thể > 1 (BUD-BR-011). */
  usageRatio: number;
  overMinor: number;
  /** Ngưỡng cảnh báo đã chạm (theo cấu hình). */
  crossed: number[];
  /** Chi bằng ngoại tệ thiếu tỷ giá (bị bỏ qua) hoặc dùng tỷ giá cũ: số liệu chỉ là ước tính. */
  fxNotes: FxNote[];
}

/** Tính tiến độ một ngân sách; chỉ tính Expense ròng trong phạm vi, Transfer/Income bỏ qua. */
export function budgetProgress(
  b: Budget,
  txns: Txn[],
  ctx: ReportCtx,
  cfg: AppConfig,
): BudgetProgress {
  if (!Number.isInteger(b.amountMinor) || b.amountMinor <= 0) throw new DomainError('amount_zero');
  const range = monthRange(b.month);
  let actual: number;
  const fxNotes: FxNote[] = [];
  if (b.scope === 'total') {
    const sm = summarize(txns, range, ctx);
    actual = sm.expenseMinor;
    // Ghi chú của summarize gồm cả khoản thu; ngân sách chỉ quan tâm khoản chi nên tính lại riêng phần chi.
    expenseByCategory(txns, range, ctx, fxNotes);
  } else {
    const byCat = expenseByCategory(txns, range, ctx, fxNotes);
    actual = b.scope.reduce((s, c) => s + (byCat.get(c) ?? 0), 0);
  }
  const ratio = actual / b.amountMinor;
  return {
    actualMinor: actual,
    remainingMinor: b.amountMinor - actual,
    usageRatio: ratio,
    overMinor: Math.max(0, actual - b.amountMinor),
    crossed: cfg.budgetWarnThresholds.filter((x) => ratio >= x),
    fxNotes,
  };
}

/** Không cho hai ngân sách tổng cùng tháng (BUD-BR-012). */
export function assertNoDuplicateTotal(candidate: Budget, others: Budget[]): void {
  if (
    candidate.scope === 'total' &&
    others.some((o) => o.id !== candidate.id && o.month === candidate.month && o.scope === 'total')
  )
    throw new DomainError('duplicate_budget');
}

/** Danh mục bị tính ở nhiều ngân sách trong cùng tháng (để cảnh báo, BUD-BR-013). */
export function categoryOverlaps(budgets: Budget[]): Map<string, ID[]> {
  const seen = new Map<string, ID[]>();
  for (const b of budgets) {
    if (b.scope === 'total') continue;
    for (const c of b.scope) {
      const k = `${b.month}|${c}`;
      seen.set(k, [...(seen.get(k) ?? []), b.id]);
    }
  }
  return new Map([...seen].filter(([, v]) => v.length > 1));
}
