import { describe, expect, it } from 'vitest';
import {
  assertNoDuplicateTotal,
  budgetProgress,
  categoryOverlaps,
  categoryTxns,
  compareSummaries,
  expenseByCategory,
  flowByAccount,
  monthRange,
  summarize,
  type Budget,
  type FxRate,
  type ReportCtx,
  type Txn,
} from '../src';
import { acc, cfg, exp, inc, NOW, TODAY, xfer } from './fixtures';

const A = acc('A', 0),
  B = acc('B', 0),
  W = acc('W', 0, { currency: 'USD' });
const ctx = (rates: FxRate[] = []): ReportCtx => ({
  accounts: new Map([A, B, W].map((a) => [a.id, a])),
  rates,
  today: TODAY,
  cfg,
});
const dec = monthRange('2026-12');
const refund = (id: string, amountMinor: number, refundOfId: string, date: string): Txn => ({
  id,
  type: 'refund',
  userId: 'u1',
  accountId: 'A',
  amountMinor,
  refundOfId,
  date,
  version: 1,
  createdAt: NOW,
  updatedAt: NOW,
});

describe('báo cáo', () => {
  const txns: Txn[] = [
    inc('i1', 'A', 30_000_000, '2026-12-01'),
    exp('e1', 'A', 8_000_000, '2026-12-02', 'food'),
    exp('e2', 'A', 5_000_000, '2026-12-03', 'rent'),
    xfer('t1', 'A', 'B', 3_000_000, '2026-12-03'),
    exp('old', 'A', 999, '2026-11-30'),
  ];
  it('Net Cash Flow = Income − Expense; chuyển khoản không tính (REP-BR-004/007)', () => {
    const s = summarize(txns, dec, ctx());
    expect(s).toMatchObject({
      incomeMinor: 30_000_000,
      expenseMinor: 13_000_000,
      netMinor: 17_000_000,
      notes: [],
    });
  });
  it('tính theo ngày giao dịch, không theo ngày tạo (GEC-008)', () => {
    expect(summarize(txns, monthRange('2026-11'), ctx()).expenseMinor).toBe(999);
  });
  it('hoàn tiền giảm chi phí ròng và danh mục của giao dịch gốc (REP-BR-011)', () => {
    const t = [...txns, refund('r1', 2_000_000, 'e1', '2026-12-04')];
    expect(summarize(t, dec, ctx()).expenseMinor).toBe(11_000_000);
    expect(expenseByCategory(t, dec, ctx()).get('food')).toBe(6_000_000);
  });
  it('xóa mềm cập nhật mọi số liệu (GEC-006)', () => {
    const t = txns.map((x) => (x.id === 'e1' ? { ...x, deletedAt: NOW } : x));
    expect(summarize(t, dec, ctx()).expenseMinor).toBe(5_000_000);
  });
  it('ngoại tệ: quy đổi theo tỷ giá, thiếu tỷ giá thì loại và ghi chú (CUR-BR-007)', () => {
    const usd: Txn = { ...exp('u', 'W', 10_000, '2026-12-02'), id: 'u' };
    const rate: FxRate = { from: 'USD', to: 'VND', rate: '25000', asOf: TODAY, source: 'manual' };
    expect(summarize([usd], dec, ctx([rate])).expenseMinor).toBe(2_500_000);
    const missing = summarize([usd, exp('v', 'A', 100, '2026-12-02')], dec, ctx());
    expect(missing.expenseMinor).toBe(100);
    expect(missing.notes).toEqual([{ currency: 'USD', reason: 'missing_rate' }]);
  });
  it('tỷ giá tự động quá hạn bị đánh dấu lỗi thời; tỷ giá nhập tay thì không', () => {
    const usd = exp('u', 'W', 100, '2026-12-02');
    const old: FxRate = {
      from: 'USD',
      to: 'VND',
      rate: '25000',
      asOf: '2026-11-01',
      source: 'auto',
    };
    expect(summarize([usd], dec, ctx([old])).notes).toEqual([
      { currency: 'USD', reason: 'stale_rate' },
    ]);
    expect(summarize([usd], dec, ctx([{ ...old, source: 'manual' }])).notes).toEqual([]);
  });
  it('theo tài khoản và so sánh kỳ', () => {
    expect(flowByAccount(txns, dec).get('A')).toEqual({
      incomeMinor: 30_000_000,
      expenseMinor: 13_000_000,
    });
    const cur = summarize(txns, dec, ctx());
    const prev = summarize(txns, monthRange('2026-11'), ctx());
    expect(compareSummaries(cur, prev).income.pct).toBeNull();
    expect(compareSummaries(cur, cur).expense).toEqual({ delta: 0, pct: 0 });
  });
});

describe('ngân sách', () => {
  const txns: Txn[] = [
    exp('e1', 'A', 4_000_000, '2026-12-02', 'food'),
    exp('e2', 'A', 2_000_000, '2026-12-03', 'fun'),
    xfer('t', 'A', 'B', 9_000_000, '2026-12-03'),
    inc('i', 'A', 9_000_000, '2026-12-01'),
  ];
  it('tiến độ theo danh mục; Transfer và Income không tính (BUD-BR-006/007)', () => {
    const b: Budget = { id: 'b', month: '2026-12', amountMinor: 5_000_000, scope: ['food'] };
    const p = budgetProgress(b, txns, ctx(), cfg);
    expect(p).toMatchObject({
      actualMinor: 4_000_000,
      remainingMinor: 1_000_000,
      overMinor: 0,
      crossed: [0.8],
    });
    expect(p.usageRatio).toBeCloseTo(0.8);
  });
  it('vượt 100% vẫn hiển thị số vượt (BUD-BR-011)', () => {
    const b: Budget = { id: 'b', month: '2026-12', amountMinor: 5_000_000, scope: 'total' };
    const p = budgetProgress(b, txns, ctx(), cfg);
    expect(p).toMatchObject({ actualMinor: 6_000_000, overMinor: 1_000_000, crossed: [0.8, 1] });
  });
  it('số tiền ngân sách phải > 0; cấm hai ngân sách tổng cùng tháng; phát hiện chồng danh mục', () => {
    expect(() =>
      budgetProgress({ id: 'b', month: '2026-12', amountMinor: 0, scope: 'total' }, [], ctx(), cfg),
    ).toThrow();
    const t1: Budget = { id: '1', month: '2026-12', amountMinor: 1, scope: 'total' };
    expect(() => assertNoDuplicateTotal({ ...t1, id: '2' }, [t1])).toThrow();
    const o = categoryOverlaps([
      { id: '1', month: '2026-12', amountMinor: 1, scope: ['food', 'fun'] },
      { id: '2', month: '2026-12', amountMinor: 1, scope: ['food'] },
    ]);
    expect([...o.keys()]).toEqual(['2026-12|food']);
  });
  it('ngưỡng cảnh báo lấy từ cấu hình', () => {
    const b: Budget = { id: 'b', month: '2026-12', amountMinor: 5_000_000, scope: ['food'] };
    expect(budgetProgress(b, txns, ctx(), { ...cfg, budgetWarnThresholds: [0.5] }).crossed).toEqual(
      [0.5],
    );
  });
});

describe('categoryTxns (REP-06)', () => {
  const list = [
    exp('e1', 'A', 1_200_000, '2026-12-01', 'food'),
    exp('e2', 'A', 150_000, '2026-12-04', 'food'),
    exp('e3', 'A', 500_000, '2026-12-02', 'fun'),
    exp('e4', 'A', 99_000, '2026-11-30', 'food'),
    refund('r1', 300_000, 'e1', '2026-12-03'),
  ];
  it('gồm chi và hoàn tiền của danh mục trong kỳ, mới nhất trước; hoàn tiền theo danh mục giao dịch gốc', () => {
    const got = categoryTxns(list, dec, 'food');
    expect(got.map((t) => t.id)).toEqual(['e2', 'r1', 'e1']);
  });
  it('tổng khớp với expenseByCategory (hoàn tiền đã trừ)', () => {
    const net = categoryTxns(list, dec, 'food').reduce(
      (s, t) =>
        s + (t.type === 'refund' ? -t.amountMinor : t.type === 'expense' ? t.amountMinor : 0),
      0,
    );
    expect(net).toBe(expenseByCategory(list, dec, ctx()).get('food'));
  });
  it('bỏ qua giao dịch đã xóa và danh mục khác', () => {
    const del = { ...exp('x', 'A', 1, '2026-12-05', 'food'), deletedAt: NOW };
    expect(categoryTxns([...list, del], dec, 'food').map((t) => t.id)).not.toContain('x');
    expect(categoryTxns(list, dec, 'none')).toEqual([]);
  });
});
