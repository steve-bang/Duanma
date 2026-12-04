import { describe, expect, it } from 'vitest';
import { RecurringService } from '../src';
import { cfg, newId, setup } from './helpers';

function env(today: { v: string }) {
  const s = setup();
  const clock = { now: () => new Date(`${today.v}T03:00:00Z`), today: () => today.v };
  const rec = new RecurringService(s.repos, s.ledger, cfg, clock, newId);
  const a = s.ledger.createAccount({
    name: 'A',
    kind: 'bank',
    currency: 'VND',
    openingMinor: 10_000_000,
  });
  const c = s.ledger.createCategory({ name: 'Nhà', type: 'expense' });
  return { ...s, rec, a, c };
}
const input = (a: string, c: string) => ({
  name: 'Tiền nhà',
  kind: 'expense' as const,
  amountMinor: 100_000,
  categoryId: c,
  accountId: a,
  frequency: 'day' as const,
  interval: 1,
  startDate: '2026-12-01',
  mode: 'ask' as const,
});

describe('định kỳ (D-64)', () => {
  it('mở lại app nhiều ngày sau: sinh bù đủ, chạy lại không trùng; bỏ qua hàng loạt', () => {
    const today = { v: '2026-12-01' };
    const e = env(today);
    const rule = e.rec.createRule(input(e.a.id, e.c.id));
    today.v = '2026-12-05';
    expect(e.rec.run().occurrences).toHaveLength(5);
    expect(e.rec.run().occurrences).toHaveLength(0);
    expect(e.rec.skipAllPending(rule.id)).toBe(5);
    expect(e.repos.listOccurrences().every((o) => o.status === 'skipped')).toBe(true);
  });
  it('tạm dừng rồi tiếp tục: không bù khoảng đã dừng', () => {
    const today = { v: '2026-12-01' };
    const e = env(today);
    const rule = e.rec.createRule(input(e.a.id, e.c.id));
    e.rec.run();
    e.rec.setRuleStatus(rule.id, 'pause');
    today.v = '2026-12-10';
    expect(e.rec.run().occurrences).toHaveLength(0);
    e.rec.setRuleStatus(rule.id, 'resume');
    today.v = '2026-12-12';
    expect(e.rec.run().occurrences.map((o) => o.dueDate)).toEqual(['2026-12-11', '2026-12-12']);
  });
  it('quy tắc có ngày kết thúc tự Ended kể cả khi lần cuối đã xử lý từ trước; không còn tính vào giới hạn gói', () => {
    const today = { v: '2026-12-01' };
    const e = env(today);
    const rule = e.rec.createRule({
      ...input(e.a.id, e.c.id),
      frequency: 'month',
      endDate: '2026-12-31',
    });
    e.rec.run(); // xử lý lần 01/12, chưa tới ngày kết thúc
    expect(e.repos.listRules()[0]?.status).toBe('active');
    today.v = '2027-01-02';
    e.rec.run();
    expect(e.repos.listRules().find((r) => r.id === rule.id)?.status).toBe('ended');
  });
});
