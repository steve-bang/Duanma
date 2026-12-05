/**
 * Mục đích: dựng dữ liệu hiển thị Giao dịch định kỳ (quy tắc, lần tới, lần chờ xác nhận) và kiểm tra biểu mẫu.
 * Quy tắc liên quan: REC-BR-001..010 (neo ngày, snapshot, xác nhận/bỏ qua, lỗi giữ chờ xử lý), GEC-009.
 * Phụ thuộc: @pfm/domain, @pfm/config, ./format.
 */
import type { AppConfig } from '@pfm/config';
import { daysInMonth, dueDateAt, dueDates, parseDate, type Account, type Category, type Frequency, type Occurrence, type RecurringRule } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';
import { parseAmountText, parseDateInput } from './format';
import { amountError } from './txnForm';

export interface RuleRow {
  rule: RecurringRule;
  /** Ngày đến hạn kế tiếp sau `today` (chỉ khi đang chạy và chưa quá ngày kết thúc). */
  nextDue?: string;
}
export interface PendingRow {
  occurrence: Occurrence;
  ruleName: string;
  /** Mã lỗi khi chế độ tự ghi thất bại (REC-BR-008). */
  failure?: string;
}

/** Ngày đến hạn đầu tiên sau `today`; undefined nếu đã quá ngày kết thúc. */
export function nextDue(r: RecurringRule, today: string): string | undefined {
  for (let k = 0; k < 100_000; k++) {
    const d = dueDateAt(r, k);
    if (r.endDate && d > r.endDate) return undefined;
    if (d > today) return d;
  }
  return undefined;
}

/** Quy tắc đang chạy/tạm dừng trước, đã kết thúc sau cùng. */
export function buildRuleRows(rules: RecurringRule[], today: string): RuleRow[] {
  const order = { active: 0, paused: 1, ended: 2 } as const;
  return [...rules]
    .sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name))
    .map((rule) => ({ rule, nextDue: rule.status === 'active' ? nextDue(rule, today) : undefined }));
}

/** Các lần đang chờ xử lý, cũ nhất trước; chỉ của quy tắc còn tồn tại. */
export function buildPending(rules: RecurringRule[], occurrences: Occurrence[]): PendingRow[] {
  const name = new Map(rules.map((r) => [r.id, r.name]));
  return occurrences
    .filter((o) => o.status === 'pending' && name.has(o.ruleId))
    .sort((a, b) => (a.dueDate < b.dueDate ? -1 : a.dueDate > b.dueDate ? 1 : 0))
    .map((occurrence) => ({ occurrence, ruleName: name.get(occurrence.ruleId) ?? '', failure: occurrence.failure }));
}

/** Trả nợ cũng là tiền ra khỏi tài khoản: hiển thị và tính như một khoản chi. */
export const moneyKind = (kind: RecurringRule['kind']): 'income' | 'expense' => (kind === 'income' ? 'income' : 'expense');

export interface RuleFormState {
  name: string;
  kind: RecurringRule['kind'];
  /** Khoản nợ (khi kind = 'debt'). */
  liabilityId?: string;
  amountText: string;
  accountId?: string;
  categoryId?: string;
  frequency: Frequency;
  intervalText: string;
  startText: string;
  endText: string;
  mode: 'ask' | 'auto';
}
export type RuleFormResult =
  | { ok: true; input: { name: string; kind: RecurringRule['kind']; liabilityId?: string; amountMinor: number; accountId: string; categoryId: string; frequency: Frequency; interval: number; startDate: string; endDate?: string; mode: 'ask' | 'auto' } }
  | { ok: false; errors: Partial<Record<'name' | 'amount' | 'account' | 'category' | 'interval' | 'start' | 'end', MessageKey>> };

/** Kiểm tra biểu mẫu quy tắc; số tiền theo tiền tệ của tài khoản được chọn. */
export function validateRuleForm(f: RuleFormState, accounts: Account[], categories: Category[], cfg: AppConfig): RuleFormResult {
  const errors: Partial<Record<'name' | 'amount' | 'account' | 'category' | 'interval' | 'start' | 'end', MessageKey>> = {};
  const acc = accounts.find((a) => a.id === f.accountId);
  if (!f.name.trim()) errors.name = 'error.name_required';
  if (!acc) errors.account = 'error.account_missing';
  const parsed = parseAmountText(f.amountText, cfg.currencies.find((c) => c.code === acc?.currency)?.exponent ?? 0, cfg.txn.amountSuffixes);
  const amount = parsed.ok ? parsed.minor : null;
  const amountErr = amountError(parsed, cfg.maxAmountMinor);
  if (amountErr) errors.amount = amountErr;
  const cat = categories.find((c) => c.id === f.categoryId);
  if (!cat || cat.type !== moneyKind(f.kind)) errors.category = 'error.category_missing';
  const interval = /^\d{1,4}$/.test(f.intervalText.trim()) ? Number(f.intervalText.trim()) : 0;
  if (interval < 1) errors.interval = 'recurring.error.interval';
  const start = parseDateInput(f.startText);
  if (!start) errors.start = 'error.date_invalid';
  const end = f.endText.trim() ? parseDateInput(f.endText) : undefined;
  if (end === null) errors.end = 'error.date_invalid';
  else if (end && start && end < start) errors.end = 'recurring.error.end_before_start';
  if (Object.keys(errors).length > 0 || amount === null || !start || !acc || !cat) return { ok: false, errors };
  return { ok: true, input: { name: f.name.trim(), kind: f.kind, liabilityId: f.kind === 'debt' ? f.liabilityId : undefined, amountMinor: amount, accountId: acc.id, categoryId: cat.id, frequency: f.frequency, interval, startDate: start, endDate: end ?? undefined, mode: f.kind === 'debt' ? 'ask' : f.mode } };
}

/** Ngày đến hạn của quy tắc đang chạy trong tháng `ym` (YYYY-MM), tôn trọng ngày kết thúc. */
function datesInMonth(r: RecurringRule, ym: string): string[] {
  if (r.status !== 'active') return [];
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const first = `${ym}-01`;
  const last = `${ym}-${String(daysInMonth(y, m)).padStart(2, '0')}`;
  return dueDates(r, null, last).filter((d) => d >= first);
}

/** Thu/chi định kỳ dự kiến trong tháng (chỉ quy tắc đang chạy, tài khoản tiền tệ gốc — khác tiền tệ không cộng nhầm). */
export function monthTotals(rules: RecurringRule[], accounts: Account[], ym: string, baseCurrency: string): { incomeMinor: number; expenseMinor: number } {
  const base = new Set(accounts.filter((a) => a.currency === baseCurrency).map((a) => a.id));
  let incomeMinor = 0;
  let expenseMinor = 0;
  for (const r of rules) {
    if (!base.has(r.accountId)) continue;
    const n = datesInMonth(r, ym).length;
    if (r.kind === 'income') incomeMinor += n * r.amountMinor;
    else expenseMinor += n * r.amountMinor;
  }
  return { incomeMinor, expenseMinor };
}

export interface CalendarItem {
  date: string;
  ruleId: string;
  name: string;
  kind: 'expense' | 'income';
  amountMinor: number;
  accountId: string;
  categoryId: string;
  mode: 'ask' | 'auto';
  /** Lần đã sinh và đang chờ xác nhận (đã đến hạn). */
  pending: boolean;
}
export interface CalendarVm {
  /** Lưới tuần bắt đầu Thứ Hai; ô ngoài tháng = null. */
  weeks: (string | null)[][];
  /** Ngày có khoản đến hạn: có chi / có thu (chấm đỏ / chấm xanh, kèm nhãn chữ ở danh sách). */
  marks: Record<string, { expense: boolean; income: boolean }>;
  items: CalendarItem[];
}

/** Lịch đến hạn của tháng `ym`: lưới tuần, ngày đánh dấu và danh sách khoản đến hạn theo ngày. */
export function buildCalendar(rules: RecurringRule[], occurrences: Occurrence[], ym: string): CalendarVm {
  const [y, m] = ym.split('-').map(Number) as [number, number];
  const n = daysInMonth(y, m);
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const pend = new Set(occurrences.filter((o) => o.status === 'pending').map((o) => `${o.ruleId}|${o.dueDate}`));
  const items: CalendarItem[] = [];
  const marks: CalendarVm['marks'] = {};
  for (const r of rules)
    for (const date of datesInMonth(r, ym)) {
      items.push({ date, ruleId: r.id, name: r.name, kind: moneyKind(r.kind), amountMinor: r.amountMinor, accountId: r.accountId, categoryId: r.categoryId, mode: r.mode, pending: pend.has(`${r.id}|${date}`) });
      const mk = (marks[date] ??= { expense: false, income: false });
      mk[moneyKind(r.kind)] = true;
    }
  items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.name.localeCompare(b.name)));
  return { weeks, marks, items };
}

/** Số ngày trong tháng của `date` — dùng để căn chữ "ngày N" của quy tắc hằng tháng. */
export function dayOfMonth(date: string): number {
  return parseDate(date).day;
}

export interface UpcomingRow {
  rule: RecurringRule;
  dueDate: string;
}
/** Các khoản đang chạy sắp đến hạn nhất (HOME-01b), gần nhất trước, tối đa `max`. */
export function upcomingRules(rules: RecurringRule[], today: string, max: number): UpcomingRow[] {
  return rules
    .filter((r) => r.status === 'active')
    .map((rule) => ({ rule, dueDate: nextDue(rule, today) }))
    .filter((x): x is UpcomingRow => !!x.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.rule.name.localeCompare(b.rule.name))
    .slice(0, Math.max(0, max));
}
