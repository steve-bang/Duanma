/**
 * Mục đích: quy tắc giao dịch định kỳ — sinh ngày đến hạn, xử lý đến hạn, xác nhận/bỏ qua.
 * Quy tắc liên quan: REC-BR-001..010, GBR-014.
 * Phụ thuộc: ./dates, ./ledger, ./types, ./errors, @pfm/config.
 */
import type { AppConfig, PlanId } from '@pfm/config';
import { addDays, addMonthsAnchored, parseDate, type ISODate } from './dates';
import { DomainError } from './errors';
import { validateNewTxn, type LedgerCtx } from './ledger';
import type { ID, Txn } from './types';

export type Frequency = 'day' | 'week' | 'month' | 'year';
/** 'debt' = trả nợ định kỳ: luôn chờ xác nhận, khi xác nhận tách gốc/lãi và giảm dư nợ khoản nợ (LIA-13). */
export type RuleKind = 'expense' | 'income' | 'debt';
export type RuleStatus = 'active' | 'paused' | 'ended';
export type OccStatus = 'pending' | 'recorded' | 'auto_recorded' | 'skipped';

export interface RecurringRule {
  id: ID;
  userId: ID;
  name: string;
  kind: RuleKind;
  /** Số tiền mỗi kỳ; với 'debt' là tổng gốc + lãi. */
  amountMinor: number;
  /** Danh mục chi; với 'debt' là danh mục của tiền lãi. */
  categoryId: ID;
  /** Khoản nợ được trả (bắt buộc khi kind = 'debt'). */
  liabilityId?: ID;
  accountId: ID;
  frequency: Frequency;
  /** Mỗi N đơn vị (>= 1). */
  interval: number;
  startDate: ISODate;
  endDate?: ISODate;
  /** 'ask' = hỏi xác nhận (mặc định); 'auto' = tự ghi (REC-BR-003). */
  mode: 'ask' | 'auto';
  status: RuleStatus;
  /** Ngày đã xử lý đến; chỉ sinh các lần đến hạn sau mốc này. */
  processedThrough: ISODate | null;
}

export interface Occurrence {
  ruleId: ID;
  dueDate: ISODate;
  status: OccStatus;
  /** Ảnh chụp thông số tại thời điểm sinh: sửa quy tắc không đổi lần đã sinh (REC-BR-005). */
  snapshot: Pick<
    RecurringRule,
    'kind' | 'amountMinor' | 'categoryId' | 'accountId' | 'name' | 'liabilityId'
  >;
  /** Lý do lỗi khi không tự ghi được (REC-BR-008). */
  failure?: string;
  txnId?: ID;
}

/** Kiểm tra quy tắc: số tiền > 0, interval >= 1, ngày kết thúc không trước ngày bắt đầu. */
export function validateRule(r: RecurringRule): void {
  if (!r.name.trim()) throw new DomainError('invalid_input', 'name');
  if (!Number.isInteger(r.amountMinor) || r.amountMinor <= 0) throw new DomainError('amount_zero');
  if (!Number.isInteger(r.interval) || r.interval < 1)
    throw new DomainError('invalid_input', 'interval');
  if (r.kind === 'debt') {
    if (!r.liabilityId) throw new DomainError('invalid_input', 'liability');
    // Trả nợ thay đổi dư nợ và số tiền chỉ là ước tính: không tự ghi, luôn hỏi xác nhận.
    if (r.mode !== 'ask') throw new DomainError('invalid_input', 'debt mode');
  }
  parseDate(r.startDate);
  if (r.endDate && r.endDate < r.startDate) throw new DomainError('invalid_input', 'endDate');
}

/** Có được tạo thêm quy tắc theo giới hạn gói không (REC-BR-009). */
export function assertCanCreateRule(activeCount: number, plan: PlanId, cfg: AppConfig): void {
  if (activeCount >= cfg.plans[plan].maxRecurringRules) throw new DomainError('limit_reached');
}

/** Ngày đến hạn thứ k (k từ 0), neo theo ngày bắt đầu; tháng/năm thiếu ngày → ngày cuối kỳ (REC-BR-002). */
export function dueDateAt(r: RecurringRule, k: number): ISODate {
  const s = r.startDate;
  switch (r.frequency) {
    case 'day':
      return addDays(s, k * r.interval);
    case 'week':
      return addDays(s, k * r.interval * 7);
    case 'month':
      return addMonthsAnchored(s, k * r.interval, parseDate(s).day);
    case 'year':
      return addMonthsAnchored(s, k * r.interval * 12, parseDate(s).day);
  }
}

/** Liệt kê các ngày đến hạn trong (after, upTo], tôn trọng ngày kết thúc. */
export function dueDates(r: RecurringRule, after: ISODate | null, upTo: ISODate): ISODate[] {
  const out: ISODate[] = [];
  for (let k = 0; k < 100_000; k++) {
    const d = dueDateAt(r, k);
    if (d > upTo || (r.endDate && d > r.endDate)) break;
    if (after === null || d > after) out.push(d);
  }
  return out;
}

/**
 * Xử lý các lần đến hạn tới `today`: chế độ 'auto' thử ghi ngay, lỗi thì giữ chờ xử lý và nêu lý do;
 * chế độ 'ask' sinh lần chờ xác nhận. Quy tắc tạm dừng/kết thúc không sinh lần mới.
 * Bị lỡ quá lâu: chỉ `cfg.recurring.autoCatchUpMax` lần gần nhất được tự ghi, các lần cũ hơn chờ xác nhận
 * (mã `catch_up_limit`) để không ghi hàng loạt âm thầm. Qua ngày kết thúc và đã xử lý hết thì quy tắc tự chuyển Ended.
 * @returns các lần mới, giao dịch tự ghi, và quy tắc đã cập nhật mốc xử lý
 */
export function processDue(
  r: RecurringRule,
  today: ISODate,
  ctx: LedgerCtx,
  newTxnId: () => ID,
  nowIso: string,
): { occurrences: Occurrence[]; txns: Txn[]; rule: RecurringRule } {
  if (r.status !== 'active') return { occurrences: [], txns: [], rule: r };
  const occurrences: Occurrence[] = [];
  const txns: Txn[] = [];
  const balances = new Map(ctx.balances ?? []);
  const dues = dueDates(r, r.processedThrough, today);
  const autoFrom = dues.length - Math.max(0, ctx.cfg.recurring.autoCatchUpMax);
  for (const [i, d] of dues.entries()) {
    const snapshot = {
      kind: r.kind,
      amountMinor: r.amountMinor,
      categoryId: r.categoryId,
      accountId: r.accountId,
      name: r.name,
      ...(r.liabilityId ? { liabilityId: r.liabilityId } : {}),
    };
    const occ: Occurrence = { ruleId: r.id, dueDate: d, status: 'pending', snapshot };
    if (r.kind === 'debt') {
      // luôn chờ xác nhận
    } else if (r.mode === 'auto' && i < autoFrom) {
      occ.failure = 'catch_up_limit';
    } else if (r.mode === 'auto') {
      const t = buildTxn(r, occ, newTxnId(), nowIso);
      try {
        validateNewTxn(t, { ...ctx, balances, today });
        txns.push(t);
        occ.status = 'auto_recorded';
        occ.txnId = t.id;
        const delta = r.kind === 'expense' ? -r.amountMinor : r.amountMinor;
        balances.set(r.accountId, (balances.get(r.accountId) ?? 0) + delta);
      } catch (e) {
        occ.failure = e instanceof DomainError ? e.code : 'unknown';
      }
    }
    occurrences.push(occ);
  }
  const finished = r.endDate !== undefined && r.endDate <= today;
  return {
    occurrences,
    txns,
    rule: { ...r, processedThrough: today, status: finished ? 'ended' : r.status },
  };
}

/** Dựng giao dịch từ một lần đến hạn, gắn nhãn "từ định kỳ" qua recurringRuleId (REC-BR-004). */
export function buildTxn(
  r: Pick<RecurringRule, 'id' | 'userId'>,
  occ: Occurrence,
  id: ID,
  nowIso: string,
  overrideAmountMinor?: number,
): Txn {
  if (occ.snapshot.kind === 'debt') throw new DomainError('invalid_input', 'debt');
  return {
    id,
    type: occ.snapshot.kind,
    userId: r.userId,
    accountId: occ.snapshot.accountId,
    categoryId: occ.snapshot.categoryId,
    amountMinor: overrideAmountMinor ?? occ.snapshot.amountMinor,
    date: occ.dueDate,
    description: occ.snapshot.name,
    recurringRuleId: r.id,
    idempotencyKey: `rec:${r.id}:${occ.dueDate}`,
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/** Xác nhận một lần chờ: có thể sửa số tiền riêng lần đó, không đổi quy tắc (REC-BR-010). */
export function confirmOccurrence(
  r: RecurringRule,
  occ: Occurrence,
  ctx: LedgerCtx,
  id: ID,
  nowIso: string,
  overrideAmountMinor?: number,
): { occurrence: Occurrence; txn: Txn } {
  if (occ.status !== 'pending') throw new DomainError('invalid_input', 'not pending');
  const txn = buildTxn(r, occ, id, nowIso, overrideAmountMinor);
  validateNewTxn(txn, ctx);
  return { occurrence: { ...occ, status: 'recorded', txnId: id, failure: undefined }, txn };
}

/** Bỏ qua một lần chờ; không ảnh hưởng quy tắc (REC-BR-010). */
export function skipOccurrence(occ: Occurrence): Occurrence {
  if (occ.status !== 'pending') throw new DomainError('invalid_input', 'not pending');
  return { ...occ, status: 'skipped' };
}

/** Tạm dừng: không xóa giao dịch đã ghi (REC-BR-006). */
export function pauseRule(r: RecurringRule): RecurringRule {
  return r.status === 'active' ? { ...r, status: 'paused' } : r;
}

/** Tiếp tục: không bù các lần trong lúc tạm dừng, chỉ sinh từ sau `today`. */
export function resumeRule(r: RecurringRule, today: ISODate): RecurringRule {
  if (r.status !== 'paused') throw new DomainError('invalid_input', 'not paused');
  return { ...r, status: 'active', processedThrough: today };
}

/** Kết thúc là cuối cùng, không hoàn tác (REC-BR-006). */
export function endRule(r: RecurringRule): RecurringRule {
  return { ...r, status: 'ended' };
}

/** Sửa quy tắc chỉ áp dụng các lần sau; lần đã sinh giữ snapshot cũ (REC-BR-005). */
export function editRule(r: RecurringRule, patch: Partial<RecurringRule>): RecurringRule {
  if (r.status === 'ended') throw new DomainError('invalid_input', 'ended');
  const n = { ...r, ...patch, id: r.id };
  validateRule(n);
  return n;
}
