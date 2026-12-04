import { describe, expect, it } from 'vitest';
import { RecurringService } from '../src';
import { cfg as baseCfg, newId, setup } from './helpers';

/** Gói Free thật: tắt cờ premiumMock, hạn mức lấy từ cấu hình. */
const free = { ...baseCfg, featureFlags: { ...baseCfg.featureFlags, premiumMock: false } };
const max = free.plans.free.maxRecurringRules;

function env() {
  const s = setup();
  const rec = new RecurringService(s.repos, s.ledger, free, s.clk, newId);
  const a = s.ledger.createAccount({
    name: 'A',
    kind: 'bank',
    currency: 'VND',
    openingMinor: 10_000_000,
  });
  const c = s.ledger.createCategory({ name: 'Nhà', type: 'expense' });
  const make = (n: number) =>
    rec.createRule({
      name: `Q${n}`,
      kind: 'expense',
      amountMinor: 100_000,
      categoryId: c.id,
      accountId: a.id,
      frequency: 'month',
      interval: 1,
      startDate: '2026-12-10',
      mode: 'ask',
    });
  return { ...s, rec, make };
}
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

describe('giới hạn gói Free: quy tắc định kỳ (D-71)', () => {
  it('chạm hạn mức thì không tạo thêm', () => {
    const e = env();
    for (let i = 0; i < max; i++) e.make(i);
    expect(code(() => e.make(99))).toBe('limit_reached');
  });
  it('quy tắc tạm dừng không chiếm hạn mức (khớp màn Premium chỉ đếm đang hoạt động)', () => {
    const e = env();
    const rules = Array.from({ length: max }, (_, i) => e.make(i));
    e.rec.setRuleStatus(rules[0]!.id, 'pause');
    expect(() => e.make(98)).not.toThrow();
  });
  it('không lách hạn mức bằng cách tạm dừng rồi tạo thêm rồi tiếp tục', () => {
    const e = env();
    const rules = Array.from({ length: max }, (_, i) => e.make(i));
    e.rec.setRuleStatus(rules[0]!.id, 'pause');
    e.make(98); // đủ max đang hoạt động
    expect(code(() => e.rec.setRuleStatus(rules[0]!.id, 'resume'))).toBe('limit_reached');
    expect(e.repos.listRules().find((r) => r.id === rules[0]!.id)?.status).toBe('paused');
  });
  it('kết thúc quy tắc giải phóng hạn mức; hạ gói không xóa quy tắc đang có', () => {
    const e = env();
    const rules = Array.from({ length: max }, (_, i) => e.make(i));
    e.rec.setRuleStatus(rules[1]!.id, 'end');
    expect(() => e.make(97)).not.toThrow();
    expect(e.repos.listRules()).toHaveLength(max + 1);
  });
});
