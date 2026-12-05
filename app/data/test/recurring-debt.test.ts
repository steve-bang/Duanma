import { describe, expect, it } from 'vitest';
import { RecurringService, WealthService } from '../src';
import { cfg, newId, setup } from './helpers';

const code = (f: () => unknown): string | undefined => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

function env(today: { v: string }) {
  const s = setup();
  const clock = { now: () => new Date(`${today.v}T03:00:00Z`), today: () => today.v };
  const rec = new RecurringService(s.repos, s.ledger, cfg, clock, newId);
  const a = s.ledger.createAccount({
    name: 'A',
    kind: 'bank',
    currency: 'VND',
    openingMinor: 50_000_000,
  });
  const lai = s.ledger.createCategory({ name: 'Lãi vay', type: 'expense' });
  const inc = s.ledger.createCategory({ name: 'Lương', type: 'income' });
  const w = new WealthService(s.repos, cfg, clock, newId);
  const l = w.createLiability({
    name: 'Vay xe',
    type: 'car_loan',
    outstandingMinor: 12_000_000,
    currency: 'VND',
    annualRatePct: 12,
  });
  return { ...s, rec, a, lai, inc, l };
}
const rule = (e: ReturnType<typeof env>, over = {}) => ({
  name: 'Trả nợ xe',
  kind: 'debt' as const,
  amountMinor: 1_120_000,
  categoryId: e.lai.id,
  liabilityId: e.l.id,
  accountId: e.a.id,
  frequency: 'month' as const,
  interval: 1,
  startDate: '2026-12-01',
  mode: 'ask' as const,
  ...over,
});

describe('trả nợ định kỳ (LIA-13)', () => {
  it('kiểm tra khi tạo: cần khoản nợ, chế độ hỏi, danh mục chi', () => {
    const e = env({ v: '2026-12-01' });
    expect(code(() => e.rec.createRule(rule(e, { liabilityId: undefined })))).toBe('invalid_input');
    expect(code(() => e.rec.createRule(rule(e, { liabilityId: 'khong-co' })))).toBe(
      'invalid_input',
    );
    expect(code(() => e.rec.createRule(rule(e, { mode: 'auto' })))).toBe('invalid_input');
    expect(code(() => e.rec.createRule(rule(e, { categoryId: e.inc.id })))).toBe(
      'category_mismatch',
    );
    expect(e.rec.createRule(rule(e)).liabilityId).toBe(e.l.id);
  });
  it('đến hạn luôn chờ xác nhận; xác nhận tách gốc/lãi, giảm dư nợ, trừ tài khoản, không trùng', () => {
    const today = { v: '2026-12-01' };
    const e = env(today);
    const r = e.rec.createRule(rule(e));
    const out = e.rec.run();
    expect(out.recorded).toHaveLength(0);
    expect(out.occurrences[0]?.status).toBe('pending');
    const before = e.repos.getLiability(e.l.id)!.outstandingMinor;
    const t = e.rec.confirm(r.id, '2026-12-01');
    // lãi tháng = 12.000.000 × 12% / 12 = 120.000; gốc = 1.120.000 − 120.000 = 1.000.000
    expect(t.type).toBe('debt_repayment');
    expect(e.repos.getLiability(e.l.id)!.outstandingMinor).toBe(before - 1_000_000);
    const txns = e.repos.listTxns({}, false);
    expect(txns.filter((x) => x.type === 'expense' && x.amountMinor === 120_000)).toHaveLength(1);
    expect(e.repos.listOccurrences()[0]?.status).toBe('recorded');
    expect(code(() => e.rec.confirm(r.id, '2026-12-01'))).toBe('invalid_input');
  });
  it('đổi số tiền riêng lần đó; bỏ qua không đổi dư nợ', () => {
    const today = { v: '2027-01-01' };
    const e = env(today);
    const r = e.rec.createRule(rule(e));
    e.rec.run();
    e.rec.skip(r.id, '2026-12-01');
    expect(e.repos.getLiability(e.l.id)!.outstandingMinor).toBe(12_000_000);
    e.rec.confirm(r.id, '2027-01-01', 2_120_000);
    expect(e.repos.getLiability(e.l.id)!.outstandingMinor).toBe(10_000_000);
  });
  it('trả hết nợ → khoản nợ chuyển đã tất toán, lần sau không xác nhận được', () => {
    const today = { v: '2027-01-01' };
    const e = env(today);
    const r = e.rec.createRule(rule(e));
    e.rec.run();
    e.rec.confirm(r.id, '2026-12-01', 12_120_000);
    expect(e.repos.getLiability(e.l.id)!.status).toBe('settled');
    expect(code(() => e.rec.confirm(r.id, '2027-01-01'))).toBe('invalid_input');
  });
});
