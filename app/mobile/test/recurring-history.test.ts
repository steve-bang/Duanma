import { describe, expect, it } from 'vitest';
import { buildHistory, failKind } from '../src/logic/recurringHistory';

const snap = { kind: 'expense', amountMinor: 1, categoryId: 'c', accountId: 'a', name: 'n' } as const;
const o = (dueDate: string, status: 'pending' | 'recorded' | 'skipped' | 'auto_recorded', failure?: string, ruleId = 'r') => ({ ruleId, dueDate, status, snapshot: snap, failure });

describe('recurringHistory', () => {
  it('lọc theo quy tắc, mới nhất trước, gắn nhãn đúng', () => {
    const rows = buildHistory([o('2026-01-05', 'recorded'), o('2026-03-05', 'pending', 'insufficient_balance'), o('2026-02-05', 'skipped'), o('2026-04-05', 'pending'), o('2026-04-05', 'recorded', undefined, 'x')], 'r');
    expect(rows.map((r) => [r.occurrence.dueDate, r.key])).toEqual([['2026-04-05', 'pending'], ['2026-03-05', 'failed'], ['2026-02-05', 'skipped'], ['2026-01-05', 'recorded']]);
  });
  it('failKind', () => {
    expect(failKind('insufficient_balance')).toBe('insufficient');
    expect(failKind('account_archived')).toBe('archived');
    expect(failKind('catch_up_limit')).toBe('other');
    expect(failKind()).toBe('other');
  });
});
