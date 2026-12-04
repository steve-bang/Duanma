/**
 * Mục đích: công thức báo cáo dùng chung (thu, chi ròng, dòng tiền ròng, theo danh mục/tài khoản, so sánh kỳ).
 * Quy tắc liên quan: REP-BR-002..011, REP-BR-014, GBR-011, GBR-013, TXN-BR-025, CUR-BR-004/007.
 * Phụ thuộc: ./fx, ./types, ./dates, ./money, @pfm/config.
 * Giả định (xem DEVIATIONS): hoàn tiền giảm chi phí ở kỳ của NGÀY HOÀN, không phải kỳ giao dịch gốc.
 */
import type { AppConfig } from '@pfm/config';
import { inRange, type ISODate } from './dates';
import { sumInBase, type FxNote } from './fx';
import type { FxRate, Money } from './money';
import type { Account, ID, Txn } from './types';

export interface ReportCtx {
  accounts: Map<ID, Account>;
  rates: FxRate[];
  today: ISODate;
  cfg: AppConfig;
}

export interface Summary {
  incomeMinor: number;
  /** Chi phí ròng = chi - hoàn tiền (REP-BR-011). */
  expenseMinor: number;
  /** Net Cash Flow = Income - Expense (REP-BR-007); Transfer và Adjustment không tính. */
  netMinor: number;
  notes: FxNote[];
}

function currencyOf(t: Txn, ctx: ReportCtx): string | undefined {
  const id = t.type === 'transfer' ? t.fromAccountId : t.accountId;
  return ctx.accounts.get(id)?.currency;
}

/** Danh mục mà một giao dịch chi/hoàn tính vào (hoàn liên kết lấy danh mục của giao dịch gốc). */
export function categoryOf(t: Txn, all: Txn[]): ID | undefined {
  if (t.type === 'expense') return t.categoryId;
  if (t.type === 'refund') {
    if (t.refundOfId) {
      const o = all.find((x) => x.id === t.refundOfId);
      if (o && o.type === 'expense') return o.categoryId;
    }
    return t.categoryId;
  }
  return undefined;
}

/**
 * Tổng hợp thu, chi ròng và dòng tiền ròng trong khoảng ngày theo NGÀY GIAO DỊCH.
 * @param txns toàn bộ giao dịch (giao dịch đã xóa bị bỏ qua)
 */
export function summarize(
  txns: Txn[],
  range: { start: ISODate; end: ISODate },
  ctx: ReportCtx,
): Summary {
  const inc: Money[] = [];
  const exp: Money[] = [];
  for (const t of txns) {
    if (t.deletedAt || !inRange(t.date, range.start, range.end)) continue;
    const cur = currencyOf(t, ctx);
    if (!cur) continue;
    if (t.type === 'income') inc.push({ minor: t.amountMinor, currency: cur });
    else if (t.type === 'expense') exp.push({ minor: t.amountMinor, currency: cur });
    else if (t.type === 'refund') exp.push({ minor: -t.amountMinor, currency: cur });
  }
  const i = sumInBase(inc, ctx.rates, ctx.today, ctx.cfg);
  const e = sumInBase(exp, ctx.rates, ctx.today, ctx.cfg);
  const notes = [...i.notes];
  for (const n of e.notes) if (!notes.some((x) => x.currency === n.currency)) notes.push(n);
  return {
    incomeMinor: i.totalMinor,
    expenseMinor: e.totalMinor,
    netMinor: i.totalMinor - e.totalMinor,
    notes,
  };
}

/** Chi phí ròng theo danh mục (đã quy đổi về tiền tệ gốc). Mỗi giao dịch chỉ vào một danh mục. */
export function expenseByCategory(
  txns: Txn[],
  range: { start: ISODate; end: ISODate },
  ctx: ReportCtx,
  notesOut?: FxNote[],
): Map<ID, number> {
  const groups = new Map<ID, Money[]>();
  for (const t of txns) {
    if (t.deletedAt || !inRange(t.date, range.start, range.end)) continue;
    if (t.type !== 'expense' && t.type !== 'refund') continue;
    const cat = categoryOf(t, txns);
    const cur = currencyOf(t, ctx);
    if (!cat || !cur) continue;
    const m = { minor: t.type === 'expense' ? t.amountMinor : -t.amountMinor, currency: cur };
    groups.set(cat, [...(groups.get(cat) ?? []), m]);
  }
  const out = new Map<ID, number>();
  for (const [k, v] of groups) {
    const r = sumInBase(v, ctx.rates, ctx.today, ctx.cfg);
    out.set(k, r.totalMinor);
    // Ghi chú tỷ giá (thiếu/cũ) cho nơi cần báo số liệu chỉ là ước tính; mỗi loại tiền một ghi chú.
    for (const n of r.notes)
      if (notesOut && !notesOut.some((x) => x.currency === n.currency)) notesOut.push(n);
  }
  return out;
}

/**
 * Các giao dịch chi và hoàn tiền thuộc một danh mục trong khoảng ngày (REP-06, mới nhất trước).
 * Cùng quy tắc gán danh mục với `expenseByCategory`, nên tổng của danh sách khớp với số trên biểu đồ.
 */
export function categoryTxns(
  txns: Txn[],
  range: { start: ISODate; end: ISODate },
  categoryId: ID,
): Txn[] {
  return txns
    .filter(
      (t) =>
        !t.deletedAt &&
        inRange(t.date, range.start, range.end) &&
        (t.type === 'expense' || t.type === 'refund') &&
        categoryOf(t, txns) === categoryId,
    )
    .sort((a, b) =>
      a.date === b.date ? b.createdAt.localeCompare(a.createdAt) : b.date.localeCompare(a.date),
    );
}

/** Thu và chi ròng theo tài khoản, giữ nguyên tiền tệ của từng tài khoản (REP-BR-006). */
export function flowByAccount(
  txns: Txn[],
  range: { start: ISODate; end: ISODate },
): Map<ID, { incomeMinor: number; expenseMinor: number }> {
  const out = new Map<ID, { incomeMinor: number; expenseMinor: number }>();
  const slot = (id: ID) => {
    let s = out.get(id);
    if (!s) out.set(id, (s = { incomeMinor: 0, expenseMinor: 0 }));
    return s;
  };
  for (const t of txns) {
    if (t.deletedAt || !inRange(t.date, range.start, range.end)) continue;
    if (t.type === 'income') slot(t.accountId).incomeMinor += t.amountMinor;
    else if (t.type === 'expense') slot(t.accountId).expenseMinor += t.amountMinor;
    else if (t.type === 'refund') slot(t.accountId).expenseMinor -= t.amountMinor;
  }
  return out;
}

/** So sánh hai kỳ: chênh lệch tuyệt đối và phần trăm (null nếu kỳ trước bằng 0). */
export function compareSummaries(
  current: Summary,
  previous: Summary,
): Record<'income' | 'expense' | 'net', { delta: number; pct: number | null }> {
  const d = (a: number, b: number) => ({
    delta: a - b,
    pct: b === 0 ? null : (a - b) / Math.abs(b),
  });
  return {
    income: d(current.incomeMinor, previous.incomeMinor),
    expense: d(current.expenseMinor, previous.expenseMinor),
    net: d(current.netMinor, previous.netMinor),
  };
}
