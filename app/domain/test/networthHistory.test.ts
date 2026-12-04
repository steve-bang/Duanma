import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import { netWorthHistory } from '../src/networthHistory';
import type { Account, Asset, AssetValuation, Liability, LiabilityChange, Txn } from '../src/types';

const acct = {
  id: 'a1',
  currency: 'VND',
  openingMinor: 1000,
  createdAt: '2026-09-15T00:00:00Z',
  archived: false,
} as unknown as Account;
const inc = (id: string, date: string, amountMinor: number) =>
  ({
    id,
    type: 'income',
    accountId: 'a1',
    categoryId: 'c',
    amountMinor,
    date,
    deletedAt: null,
  }) as unknown as Txn;
const asset = { id: 's1', currency: 'VND', owned: true, valueMinor: 9999 } as unknown as Asset;
const sold = { id: 's2', currency: 'VND', owned: false, valueMinor: 5 } as unknown as Asset;
const liab = {
  id: 'l1',
  currency: 'VND',
  outstandingMinor: 1,
  status: 'active',
} as unknown as Liability;
const vals: AssetValuation[] = [
  { assetId: 's1', asOf: '2026-10-05', valueMinor: 4000, kind: 'initial' },
  { assetId: 's1', asOf: '2026-12-01', valueMinor: 4500, kind: 'update' },
  { assetId: 's2', asOf: '2026-10-05', valueMinor: 5, kind: 'initial' },
];
const chg: LiabilityChange[] = [
  { liabilityId: 'l1', asOf: '2026-11-02', outstandingMinor: 2000, kind: 'initial' },
  { liabilityId: 'l1', asOf: '2026-12-02', outstandingMinor: 1500, kind: 'repayment' },
];
const input = {
  accounts: [acct],
  txns: [inc('t1', '2026-10-20', 500), inc('t2', '2026-12-03', 300)],
  assets: [asset, sold],
  liabilities: [liab],
  valuations: vals,
  changes: chg,
  rates: [],
};

describe('lịch sử Net Worth', () => {
  const h = netWorthHistory(input, 4, '2026-12-04', cfg);
  const nw = (m: string) => h.find((p) => p.month === m)!.netWorth.netWorthMinor;
  it('đủ số tháng, cũ → mới, tháng hiện tại chốt ở hôm nay', () => {
    expect(h.map((p) => p.month)).toEqual(['2026-09', '2026-10', '2026-11', '2026-12']);
    expect(h[3]!.asOf).toBe('2026-12-04');
    expect(h[0]!.asOf).toBe('2026-09-30');
  });
  it('dựng lại theo từng mốc: tài khoản từ ngày tạo, định giá và dư nợ gần nhất tại mốc', () => {
    expect(nw('2026-09')).toBe(1000);
    expect(nw('2026-10')).toBe(1000 + 500 + 4000);
    expect(nw('2026-11')).toBe(1500 + 4000 - 2000);
    expect(nw('2026-12')).toBe(1800 + 4500 - 1500);
  });
  it('tài sản ngừng sở hữu không nằm trong lịch sử; Net Worth được phép âm', () => {
    expect(h[1]!.netWorth.otherAssetsMinor).toBe(4000);
    const neg = netWorthHistory({ ...input, assets: [], valuations: [] }, 1, '2026-11-30', cfg);
    expect(neg[0]!.netWorth.netWorthMinor).toBe(1500 - 2000);
  });
  it('tháng không có dữ liệu: không lỗi; đầu vào không bị sửa', () => {
    const e = netWorthHistory(
      {
        accounts: [],
        txns: [],
        assets: [],
        liabilities: [],
        valuations: [],
        changes: [],
        rates: [],
      },
      2,
      '2026-01-15',
      cfg,
    );
    expect(e.map((p) => p.netWorth.netWorthMinor)).toEqual([0, 0]);
    expect(e[0]!.month).toBe('2025-12');
    expect(asset.valueMinor).toBe(9999);
  });
});
