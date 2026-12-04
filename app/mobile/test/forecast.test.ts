import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import type { Account, RecurringRule, Txn } from '@pfm/domain';
import { buildForecast, defaultOptions } from '../src/logic/forecastVm';

const acc = (id: string, currency = 'VND', allowNegative = false) =>
  ({ id, name: id, currency, allowNegative, archived: false, openingMinor: 1000, kind: 'cash' }) as unknown as Account;
const exp = (id: string, date: string, amountMinor: number, accountId = 'a1') =>
  ({ id, type: 'expense', accountId, categoryId: 'c', amountMinor, date, userId: 'u', version: 1, createdAt: date, updatedAt: date, deletedAt: null }) as unknown as Txn;
const rule = (p: Partial<RecurringRule>): RecurringRule =>
  ({ id: 'r', userId: 'u', name: 'Thuê nhà', kind: 'expense', amountMinor: 600, categoryId: 'c', accountId: 'a1', frequency: 'month', interval: 1, startDate: '2026-12-10', mode: 'ask', status: 'active', processedThrough: null, ...p }) as RecurringRule;
const empty = { budgets: [], categories: [], rates: [] };

describe('dự báo (view model)', () => {
  it('chỉ có khoản định kỳ: số dư giảm đúng ngày, cảnh báo âm cho tài khoản không cho âm', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [], rules: [rule({})] },
      { ...defaultOptions(cfg), avgSpend: false },
      '2026-12-04',
      cfg,
    );
    expect(r.startBalanceMinor).toBe(1000);
    expect(r.points).toHaveLength(30);
    expect(r.assumptions).toEqual(['recurring']);
    expect(r.points.find((p) => p.date === '2026-12-09')!.balanceMinor).toBe(1000);
    expect(r.points.find((p) => p.date === '2026-12-10')!.balanceMinor).toBe(400);
    // Lần 2 vào 10/01 nằm ngoài 30 ngày → vẫn dương
    expect(r.endBalanceMinor).toBe(400);
    expect(r.totalNegativeFrom).toBeUndefined();
    expect(r.weeks.length).toBe(5);
  });
  it('số dư âm: tổng và từng tài khoản', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [], rules: [rule({ amountMinor: 1500 })] },
      { ...defaultOptions(cfg), avgSpend: false },
      '2026-12-04',
      cfg,
    );
    expect(r.totalNegativeFrom).toBe('2026-12-10');
    expect(r.accountWarnings).toEqual([{ accountId: 'a1', name: 'a1', firstDate: '2026-12-10' }]);
  });
  it('thiếu lịch sử thì không dùng chi tiêu trung bình và báo insufficientHistory (FCS-BR-004)', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-12-01', 300)], rules: [] },
      { ...defaultOptions(cfg), recurring: false },
      '2026-12-04',
      cfg,
    );
    expect(r.insufficientHistory).toBe(true);
    expect(r.assumptions).not.toContain('avg_spend');
    expect(r.hasAnySource).toBe(false);
  });
  it('đủ lịch sử: dùng chi tiêu trung bình mỗi ngày', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1')], txns: [exp('1', '2026-10-05', 3000), exp('2', '2026-11-20', 600)], rules: [] },
      { ...defaultOptions(cfg), recurring: false },
      '2026-12-04',
      cfg,
    );
    expect(r.insufficientHistory).toBe(false);
    expect(r.assumptions).toEqual(['avg_spend']);
    expect(r.endBalanceMinor).toBeLessThan(r.startBalanceMinor);
  });
  it('loại ngoại tệ khỏi tổng và đếm số tài khoản bị loại', () => {
    const r = buildForecast(
      { ...empty, accounts: [acc('a1'), acc('u1', 'USD')], txns: [], rules: [] },
      defaultOptions(cfg),
      '2026-12-04',
      cfg,
    );
    expect(r.foreignExcluded).toBe(1);
    expect(r.startBalanceMinor).toBe(1000);
  });
  it('không có tài khoản: không lỗi', () => {
    const r = buildForecast({ ...empty, accounts: [], txns: [], rules: [] }, defaultOptions(cfg), '2026-12-04', cfg);
    expect(r.startBalanceMinor).toBe(0);
    expect(r.points).toHaveLength(30);
  });
});
