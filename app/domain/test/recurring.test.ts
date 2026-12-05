import { describe, expect, it } from 'vitest';
import {
  assertCanCreateRule,
  confirmOccurrence,
  dueDates,
  editRule,
  endRule,
  pauseRule,
  processDue,
  resumeRule,
  skipOccurrence,
  validateRule,
  allBalances,
  type LedgerCtx,
  type RecurringRule,
} from '../src';
import { acc, cat, cfg, NOW, TODAY } from './fixtures';

const rule = (over: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r1',
  userId: 'u1',
  name: 'Tiền nhà',
  kind: 'expense',
  amountMinor: 5_000_000,
  categoryId: 'food',
  accountId: 'A',
  frequency: 'month',
  interval: 1,
  startDate: '2026-01-31',
  mode: 'ask',
  status: 'active',
  processedThrough: null,
  ...over,
});
const ctxFor = (balance: number, over = {}): LedgerCtx => {
  const A = acc('A', balance, over);
  return {
    accounts: new Map([['A', A]]),
    categories: new Map([['food', cat('food', 'expense')]]),
    cfg,
    today: TODAY,
    balances: allBalances([A], []),
  };
};
let n = 0;
const nid = () => `t${++n}`;

describe('ngày đến hạn', () => {
  it('hàng tháng neo ngày 31: 28/2 rồi 31/3 (REC-BR-002)', () => {
    expect(dueDates(rule(), null, '2026-04-30')).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });
  it('mỗi N đơn vị, tuần, ngày, năm; tôn trọng ngày kết thúc', () => {
    expect(
      dueDates(
        rule({ frequency: 'week', interval: 2, startDate: '2026-12-01' }),
        null,
        '2026-12-31',
      ),
    ).toEqual(['2026-12-01', '2026-12-15', '2026-12-29']);
    expect(
      dueDates(
        rule({ frequency: 'day', interval: 3, startDate: '2026-12-01', endDate: '2026-12-07' }),
        null,
        '2026-12-31',
      ),
    ).toEqual(['2026-12-01', '2026-12-04', '2026-12-07']);
    expect(
      dueDates(rule({ frequency: 'year', startDate: '2024-02-29' }), null, '2028-12-31'),
    ).toEqual(['2024-02-29', '2025-02-28', '2026-02-28', '2027-02-28', '2028-02-29']);
  });
  it('chỉ lấy các lần sau mốc đã xử lý', () => {
    expect(dueDates(rule(), '2026-02-28', '2026-03-31')).toEqual(['2026-03-31']);
  });
});

describe('xử lý đến hạn', () => {
  it('chế độ hỏi: sinh lần chờ xác nhận, chưa ghi giao dịch (REC-BR-003)', () => {
    const r = processDue(rule({ startDate: '2026-11-04' }), TODAY, ctxFor(10_000_000), nid, NOW);
    expect(r.txns).toEqual([]);
    expect(r.occurrences.map((o) => [o.dueDate, o.status])).toEqual([
      ['2026-11-04', 'pending'],
      ['2026-12-04', 'pending'],
    ]);
    expect(r.rule.processedThrough).toBe(TODAY);
  });
  it('chạy lại không sinh trùng (idempotent theo mốc xử lý)', () => {
    const once = processDue(rule({ startDate: '2026-11-04' }), TODAY, ctxFor(1e9), nid, NOW);
    expect(processDue(once.rule, TODAY, ctxFor(1e9), nid, NOW).occurrences).toEqual([]);
  });
  it('tự ghi: tạo giao dịch có nhãn định kỳ và khóa chống trùng (REC-BR-004)', () => {
    const r = processDue(
      rule({ mode: 'auto', startDate: TODAY }),
      TODAY,
      ctxFor(10_000_000),
      nid,
      NOW,
    );
    expect(r.txns).toHaveLength(1);
    expect(r.txns[0]).toMatchObject({
      recurringRuleId: 'r1',
      idempotencyKey: `rec:r1:${TODAY}`,
      date: TODAY,
    });
    expect(r.occurrences[0]?.status).toBe('auto_recorded');
  });
  it('tự ghi lỗi (vượt số dư / tài khoản lưu trữ): không ghi, giữ chờ xử lý kèm lý do (REC-BR-008)', () => {
    const low = processDue(
      rule({ mode: 'auto', startDate: TODAY }),
      TODAY,
      ctxFor(1_000),
      nid,
      NOW,
    );
    expect(low.txns).toEqual([]);
    expect(low.occurrences[0]).toMatchObject({
      status: 'pending',
      failure: 'insufficient_balance',
    });
    const arch = processDue(
      rule({ mode: 'auto', startDate: TODAY }),
      TODAY,
      ctxFor(1e9, { archived: true }),
      nid,
      NOW,
    );
    expect(arch.occurrences[0]).toMatchObject({ status: 'pending', failure: 'account_archived' });
  });
  it('tự ghi nhiều lần liên tiếp tính số dư còn lại sau mỗi lần', () => {
    const r = processDue(
      rule({ mode: 'auto', startDate: '2026-11-04' }),
      TODAY,
      ctxFor(7_000_000),
      nid,
      NOW,
    );
    expect(r.occurrences.map((o) => o.status)).toEqual(['auto_recorded', 'pending']);
  });
  it('tạm dừng / kết thúc không sinh lần mới; tiếp tục không bù (REC-BR-006)', () => {
    expect(processDue(pauseRule(rule()), TODAY, ctxFor(1e9), nid, NOW).occurrences).toEqual([]);
    expect(processDue(endRule(rule()), TODAY, ctxFor(1e9), nid, NOW).occurrences).toEqual([]);
    expect(resumeRule(pauseRule(rule({ startDate: '2026-01-04' })), TODAY).processedThrough).toBe(
      TODAY,
    );
  });
});

describe('xác nhận, bỏ qua, sửa', () => {
  it('xác nhận có thể đổi số tiền riêng lần đó; quy tắc giữ nguyên (REC-BR-010)', () => {
    const r = rule({ startDate: TODAY });
    const occ = processDue(r, TODAY, ctxFor(1e9), nid, NOW).occurrences[0]!;
    const { txn, occurrence } = confirmOccurrence(r, occ, ctxFor(1e9), 'x1', NOW, 4_500_000);
    expect(txn).toMatchObject({ amountMinor: 4_500_000, recurringRuleId: 'r1' });
    expect(occurrence.status).toBe('recorded');
    expect(r.amountMinor).toBe(5_000_000);
    expect(() => confirmOccurrence(r, occurrence, ctxFor(1e9), 'x2', NOW)).toThrow();
  });
  it('bỏ qua một lần', () => {
    const occ = processDue(rule({ startDate: TODAY }), TODAY, ctxFor(1e9), nid, NOW)
      .occurrences[0]!;
    expect(skipOccurrence(occ).status).toBe('skipped');
  });
  it('sửa quy tắc không đổi lần đã sinh (snapshot) (REC-BR-005)', () => {
    const r = rule({ startDate: TODAY });
    const occ = processDue(r, TODAY, ctxFor(1e9), nid, NOW).occurrences[0]!;
    const edited = editRule(r, { amountMinor: 9_000_000 });
    expect(edited.amountMinor).toBe(9_000_000);
    expect(occ.snapshot.amountMinor).toBe(5_000_000);
    expect(() => editRule(endRule(r), { name: 'x' })).toThrow();
  });
  it('kiểm tra quy tắc và giới hạn gói theo cấu hình (REC-BR-001/009)', () => {
    expect(() => validateRule(rule({ amountMinor: 0 }))).toThrow();
    expect(() => validateRule(rule({ interval: 0 }))).toThrow();
    expect(() => validateRule(rule({ endDate: '2025-01-01' }))).toThrow();
    expect(() => assertCanCreateRule(cfg.plans.free.maxRecurringRules, 'free', cfg)).toThrow();
    expect(() =>
      assertCanCreateRule(cfg.plans.free.maxRecurringRules, 'premium', cfg),
    ).not.toThrow();
  });
});

describe('bị lỡ lâu và kết thúc (D-64)', () => {
  it('tự ghi chỉ cho các lần gần nhất; lần cũ hơn chờ xác nhận với mã catch_up_limit', () => {
    const small = { ...cfg, recurring: { ...cfg.recurring, autoCatchUpMax: 2 } };
    const r = rule({ mode: 'auto', frequency: 'day', startDate: '2026-12-01', amountMinor: 1_000 });
    const out = processDue(r, '2026-12-05', { ...ctxFor(1_000_000), cfg: small }, nid, NOW);
    expect(out.occurrences.map((o) => [o.dueDate, o.status, o.failure])).toEqual([
      ['2026-12-01', 'pending', 'catch_up_limit'],
      ['2026-12-02', 'pending', 'catch_up_limit'],
      ['2026-12-03', 'pending', 'catch_up_limit'],
      ['2026-12-04', 'auto_recorded', undefined],
      ['2026-12-05', 'auto_recorded', undefined],
    ]);
    expect(out.txns).toHaveLength(2);
  });
  it('chế độ hỏi không bị giới hạn: mọi lần đều chờ xác nhận', () => {
    const small = { ...cfg, recurring: { ...cfg.recurring, autoCatchUpMax: 1 } };
    const r = rule({ frequency: 'day', startDate: '2026-12-01' });
    const out = processDue(r, '2026-12-03', { ...ctxFor(0), cfg: small }, nid, NOW);
    expect(out.occurrences.map((o) => o.status)).toEqual(['pending', 'pending', 'pending']);
    expect(out.occurrences.every((o) => o.failure === undefined)).toBe(true);
  });
  it('qua ngày kết thúc và đã xử lý hết thì tự chuyển Ended; chưa tới thì vẫn Active', () => {
    const r = rule({ frequency: 'day', startDate: '2026-12-01', endDate: '2026-12-03' });
    expect(processDue(r, '2026-12-02', ctxFor(0), nid, NOW).rule.status).toBe('active');
    const done = processDue(r, '2026-12-03', ctxFor(0), nid, NOW);
    expect(done.rule.status).toBe('ended');
    expect(done.occurrences).toHaveLength(3);
  });
});
