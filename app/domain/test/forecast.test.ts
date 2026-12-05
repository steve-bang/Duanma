import { describe, expect, it } from 'vitest';
import { forecastAccount, type RecurringRule } from '../src';
import { acc, cfg } from './fixtures';

const M = 1_000_000;
const rule = (over: Partial<RecurringRule> = {}): RecurringRule => ({
  id: 'r',
  userId: 'u1',
  name: 'Tiền nhà',
  kind: 'expense',
  amountMinor: 5 * M,
  categoryId: 'c',
  accountId: 'A',
  frequency: 'month',
  interval: 1,
  startDate: '2026-12-10',
  mode: 'ask',
  status: 'active',
  processedThrough: null,
  ...over,
});

describe('dự báo', () => {
  it('trừ khoản định kỳ vào đúng ngày; mọi điểm đều là dự báo (FCS-BR-001)', () => {
    const r = forecastAccount(
      acc('A', 10 * M),
      10 * M,
      [rule()],
      { recurring: true },
      '2026-12-04',
      '2026-12-12',
      cfg,
    );
    expect(r.points.every((p) => p.projected)).toBe(true);
    expect(r.points.find((p) => p.date === '2026-12-09')?.balanceMinor).toBe(10 * M);
    expect(r.points.find((p) => p.date === '2026-12-10')?.balanceMinor).toBe(5 * M);
    expect(r.assumptions).toEqual(['recurring']);
  });
  it('trả nợ định kỳ trừ vào số dư như khoản chi (LIA-13)', () => {
    const r = forecastAccount(
      acc('A', 10 * M),
      10 * M,
      [rule({ kind: 'debt', liabilityId: 'L1' })],
      { recurring: true },
      '2026-12-04',
      '2026-12-12',
      cfg,
    );
    expect(r.points.find((p) => p.date === '2026-12-10')?.balanceMinor).toBe(5 * M);
  });
  it('cảnh báo số dư âm chỉ với tài khoản không cho âm (FCS-BR-005)', () => {
    const args: [RecurringRule[], { recurring: boolean }, string, string, typeof cfg] = [
      [rule()],
      { recurring: true },
      '2026-12-04',
      '2026-12-12',
      cfg,
    ];
    expect(forecastAccount(acc('A', 2 * M), 2 * M, ...args).negativeWarnings).toEqual([
      { accountId: 'A', firstDate: '2026-12-10' },
    ]);
    expect(
      forecastAccount(acc('A', 2 * M, { allowNegative: true }), 2 * M, ...args).negativeWarnings,
    ).toEqual([]);
  });
  it('không dự báo từ chi tiêu trung bình khi thiếu lịch sử, và nói rõ (FCS-BR-004)', () => {
    const r = forecastAccount(
      acc('A', 10 * M),
      10 * M,
      [],
      { recurring: false, avgDailySpendMinor: 100_000, historyDays: 10 },
      '2026-12-04',
      '2026-12-08',
      cfg,
    );
    expect(r.insufficientHistory).toBe(true);
    expect(r.points.at(-1)?.balanceMinor).toBe(10 * M);
  });
  it('đủ lịch sử: trừ chi tiêu trung bình mỗi ngày', () => {
    const r = forecastAccount(
      acc('A', 10 * M),
      10 * M,
      [],
      { recurring: false, avgDailySpendMinor: 100_000, historyDays: 60 },
      '2026-12-04',
      '2026-12-08',
      cfg,
    );
    expect(r.points.at(-1)?.balanceMinor).toBe(10 * M - 4 * 100_000);
    expect(r.assumptions).toEqual(['avg_spend']);
  });
  it('bật cả ngân sách còn lại và trung bình: lấy mức lớn hơn, không cộng trùng', () => {
    const r = forecastAccount(
      acc('A', 10 * M),
      10 * M,
      [],
      {
        recurring: false,
        budgetRemainingMinor: 27 * 100_000,
        avgDailySpendMinor: 50_000,
        historyDays: 60,
      },
      '2026-12-04',
      '2026-12-06',
      cfg,
    );
    // còn 27 ngày trong tháng → 100.000/ngày > 50.000
    expect(r.points.at(-1)?.balanceMinor).toBe(10 * M - 2 * 100_000);
  });
  it('quy tắc tạm dừng hoặc của tài khoản khác không vào dự báo', () => {
    const r = forecastAccount(
      acc('A', 10 * M),
      10 * M,
      [rule({ status: 'paused' }), rule({ accountId: 'B' })],
      { recurring: true },
      '2026-12-04',
      '2026-12-12',
      cfg,
    );
    expect(r.points.at(-1)?.balanceMinor).toBe(10 * M);
  });
});
