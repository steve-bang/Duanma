/**
 * Mục đích: dựng dữ liệu cho màn Ngân sách theo canvas c07 (thẻ tổng, danh sách theo danh mục, nhãn mức, số ngày còn lại).
 * Quy tắc: BUD-BR-009..011 (vượt vẫn hiển thị > 100%, nhãn "Vượt N%" tính từ phần chi quá hạn mức), BUD-BR-016 (ngưỡng từ cấu hình).
 * Phụ thuộc: logic/planVm, logic/categoryStyle, @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { tf } from '@pfm/i18n';
import { daysInMonth, monthRange, parseDate, type Category } from '@pfm/domain';
import { categoryLook, type CategoryLook } from './categoryStyle';
import type { BudgetLevel, BudgetRow } from './planVm';

export interface BudgetItem {
  id: string;
  /** Tên các danh mục trong phạm vi, nối bằng dấu phẩy. */
  title: string;
  /** Kiểu của danh mục đầu tiên trong phạm vi (ngân sách nhiều danh mục dùng chung một ô). */
  look: CategoryLook;
  actualMinor: number;
  limitMinor: number;
  level: BudgetLevel;
  /** Phần trăm làm tròn, có thể > 100 khi vượt (BUD-BR-011). */
  pct: number;
  /** Phần trăm vượt hạn mức (làm tròn), 0 khi chưa vượt. */
  overPct: number;
  overMinor: number;
  remainingMinor: number;
  hasFxNote: boolean;
}

export interface BudgetOverview {
  total: BudgetItem | null;
  items: BudgetItem[];
  /** Có hai ngân sách cùng chứa một danh mục (BUD-BR-013) — do màn hình cảnh báo. */
  count: number;
}

function toItem(r: BudgetRow, categories: Category[], cfg: AppConfig): BudgetItem {
  const ids = r.budget.scope === 'total' ? [] : r.budget.scope;
  const first = categories.find((c) => c.id === ids[0]);
  const look = first
    ? categoryLook(first, cfg)
    : { icon: cfg.categoryStyle.fallbackIcon, color: cfg.categoryStyle.colors[0] ?? '#5A6B82' };
  const limit = r.budget.amountMinor;
  return {
    id: r.budget.id,
    title: r.scopeNames ? r.scopeNames.join(', ') : '',
    look,
    actualMinor: r.progress.actualMinor,
    limitMinor: limit,
    level: r.level,
    pct: Math.round(r.progress.usageRatio * 100),
    overPct: r.progress.overMinor > 0 && limit > 0 ? Math.round((r.progress.overMinor / limit) * 100) : 0,
    overMinor: r.progress.overMinor,
    remainingMinor: r.progress.remainingMinor,
    hasFxNote: r.progress.fxNotes.length > 0,
  };
}

/** Tách thẻ ngân sách tổng và danh sách theo danh mục từ các dòng đã tính tiến độ. */
export function budgetOverview(rows: BudgetRow[], categories: Category[], cfg: AppConfig): BudgetOverview {
  const items = rows.map((r) => toItem(r, categories, cfg));
  const totalIdx = rows.findIndex((r) => r.budget.scope === 'total');
  return {
    total: totalIdx >= 0 ? items[totalIdx]! : null,
    items: items.filter((_, i) => rows[i]!.budget.scope !== 'total'),
    count: rows.length,
  };
}

/** Số ngày còn lại trong tháng (không tính hôm nay, như canvas); null khi hôm nay không nằm trong tháng đó. */
export function daysLeftInMonth(month: string, today: string): number | null {
  const { start, end } = monthRange(month);
  if (today < start || today > end) return null;
  const p = parseDate(today);
  return daysInMonth(p.y, p.m) - p.day;
}

/** "01–31/12": ngày đầu–cuối của tháng, dùng cạnh chip tháng. */
export function monthSpanLabel(month: string): string {
  const { start, end } = monthRange(month);
  const d = (iso: string) => iso.slice(8, 10);
  return `${d(start)}–${d(end)}/${month.slice(5, 7)}`;
}

/** Nhãn mức: "Vượt 13%", "Sắp vượt · 93%", "Đã dùng hết · 100%"; mức bình thường chỉ là con số phần trăm. */
export function levelBadgeText(i: Pick<BudgetItem, 'level' | 'pct' | 'overPct'>): string {
  if (i.level === 'over') return tf('budget.badge.over', { pct: i.overPct });
  if (i.level === 'warn') return tf('budget.badge.near', { pct: i.pct });
  if (i.level === 'reached') return tf('budget.badge.reached', { pct: i.pct });
  return `${i.pct}%`;
}
