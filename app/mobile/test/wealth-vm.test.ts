import { describe, expect, it } from 'vitest';
import type { Account, NetWorthPoint } from '@pfm/domain';
import { historyRows, rangeLabel, wealthBreakdown, type WealthVm } from '../src/logic/wealthVm';

const nw = (netWorthMinor: number) => ({ netWorthMinor, cashMinor: 0, otherAssetsMinor: 0, liabilitiesMinor: 0, notes: [] }) as unknown as NetWorthPoint['netWorth'];
const w = (net: number): WealthVm =>
  ({
    nw: nw(net),
    assets: { owned: [{}, {}] as never, archived: [{}] as never },
    liabilities: { active: [{}] as never, archived: [{}] as never, settled: [{}, {}] as never },
  }) as WealthVm;

describe('Tài sản ròng — thẻ tổng và lịch sử (c10)', () => {
  it('đếm thành phần: tài khoản đang hoạt động, tài sản đang sở hữu, nợ còn dư (kể cả lưu trữ, không tính đã tất toán)', () => {
    const accounts = [{ archived: false }, { archived: true }, { archived: false }] as Account[];
    expect(wealthBreakdown(w(5), accounts)).toEqual({ accountCount: 2, assetCount: 2, liabilityCount: 2, negative: false });
  });
  it('âm khi tài sản ròng < 0; 0 không phải âm', () => {
    expect(wealthBreakdown(w(-36_400_000), []).negative).toBe(true);
    expect(wealthBreakdown(w(0), []).negative).toBe(false);
  });
  it('các mốc: mới nhất trước, tháng hiện tại ghi "đến hôm nay", tháng cũ ghi "Cuối tháng"', () => {
    const pts = [
      { month: '2026-10', asOf: '2026-10-31', netWorth: nw(262) },
      { month: '2026-11', asOf: '2026-11-30', netWorth: nw(275) },
      { month: '2026-12', asOf: '2026-12-05', netWorth: nw(290) },
    ] as NetWorthPoint[];
    const rows = historyRows(pts, '2026-12-05');
    expect(rows.map((r) => r.month)).toEqual(['2026-12', '2026-11', '2026-10']);
    expect(rows[0]).toMatchObject({ title: 'Tháng 12/2026 (đến hôm nay)', snapshot: 'Chụp ngày 05/12/2026', netWorthMinor: 290 });
    expect(rows[1]).toMatchObject({ title: 'Cuối tháng 11/2026', snapshot: 'Chụp ngày 30/11/2026' });
  });
  it('nhãn khoảng', () => expect(rangeLabel(12)).toBe('12 tháng'));
});
