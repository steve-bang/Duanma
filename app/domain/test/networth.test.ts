import { describe, expect, it } from 'vitest';
import {
  applyPrincipalPayment,
  netWorth,
  validateAsset,
  type Asset,
  type FxRate,
  type Liability,
} from '../src';
import { acc, cfg, inc, NOW, TODAY } from './fixtures';

const au = { version: 1, createdAt: NOW, updatedAt: NOW };
const asset = (id: string, valueMinor: number, over: Partial<Asset> = {}): Asset => ({
  id,
  userId: 'u1',
  name: id,
  type: 'gold',
  valueMinor,
  currency: 'VND',
  owned: true,
  ...au,
  ...over,
});
const debt = (id: string, outstandingMinor: number): Liability => ({
  id,
  userId: 'u1',
  name: id,
  type: 'loan',
  outstandingMinor,
  currency: 'VND',
  status: 'active',
  ...au,
});
const M = 1_000_000;

describe('Net Worth', () => {
  it('ví dụ BA: ngân hàng 100, tiền mặt 10, vàng 30, xe 300, vay 150 (triệu) → 290 triệu', () => {
    const nw = netWorth(
      [acc('bank', 100 * M), acc('cash', 10 * M, { kind: 'cash' })],
      [],
      [asset('gold', 30 * M), asset('car', 300 * M)],
      [debt('loan', 150 * M)],
      [],
      TODAY,
      cfg,
    );
    expect(nw).toMatchObject({
      cashMinor: 110 * M,
      otherAssetsMinor: 330 * M,
      liabilitiesMinor: 150 * M,
      netWorthMinor: 290 * M,
    });
  });
  it('cho phép âm; tài sản đã bán không tính; tài khoản lưu trữ còn số dư vẫn tính (NW-BR-010..012)', () => {
    const nw = netWorth(
      [acc('a', 5 * M, { archived: true })],
      [],
      [asset('x', 99 * M, { owned: false })],
      [debt('d', 20 * M)],
      [],
      TODAY,
      cfg,
    );
    expect(nw.netWorthMinor).toBe(-15 * M);
  });
  it('số dư tài khoản lấy từ lịch sử giao dịch, không cộng trùng vào tài sản', () => {
    const nw = netWorth(
      [acc('a', 0)],
      [inc('i', 'a', 7 * M, '2026-12-01')],
      [],
      [],
      [],
      TODAY,
      cfg,
    );
    expect(nw.netWorthMinor).toBe(7 * M);
  });
  it('ngoại tệ quy đổi: Wise 1.250 USD × 25.380 = 31.725.000 và ghi chú khi thiếu tỷ giá', () => {
    const W = acc('w', 125_000, { currency: 'USD' });
    const rate: FxRate = { from: 'USD', to: 'VND', rate: '25380', asOf: TODAY, source: 'manual' };
    expect(netWorth([W], [], [], [], [rate], TODAY, cfg).cashMinor).toBe(31_725_000);
    const miss = netWorth([W, acc('v', 100)], [], [], [], [], TODAY, cfg);
    expect(miss.cashMinor).toBe(100);
    expect(miss.notes).toEqual([{ currency: 'USD', reason: 'missing_rate' }]);
  });
  it('không cho khai báo tài khoản tiền như tài sản (AST-BR-009); giá trị không âm', () => {
    expect(() => validateAsset({ type: 'bank', valueMinor: 1 })).toThrow();
    expect(() => validateAsset({ type: 'gold', valueMinor: -1 })).toThrow();
    expect(() => validateAsset({ type: 'gold', valueMinor: 0 })).not.toThrow();
  });
});

describe('trả nợ gốc', () => {
  it('giảm dư nợ; về 0 thì Settled (LIA-BR-012); không trả quá dư nợ', () => {
    const d = debt('d', 10 * M);
    const p1 = applyPrincipalPayment(d, 4 * M, NOW);
    expect(p1).toMatchObject({ outstandingMinor: 6 * M, status: 'active', version: 2 });
    expect(applyPrincipalPayment(p1, 6 * M, NOW)).toMatchObject({
      outstandingMinor: 0,
      status: 'settled',
    });
    expect(() => applyPrincipalPayment(d, 11 * M, NOW)).toThrow();
    expect(() => applyPrincipalPayment(d, 0, NOW)).toThrow();
  });
});
