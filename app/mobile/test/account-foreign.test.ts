import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import type { FxRate } from '@pfm/domain';
import { foreignInfo } from '../src/logic/accountsVm';

const rate = (p: Partial<FxRate> = {}): FxRate => ({ from: 'USD', to: 'VND', rate: '25380', asOf: '2026-12-01', source: 'manual', ...p });
describe('thông tin quy đổi tài khoản ngoại tệ', () => {
  it('tiền tệ gốc: không có', () => expect(foreignInfo({ currency: 'VND' }, 100, [], '2026-12-05', cfg)).toBeNull());
  it('có tỷ giá: quy đổi đúng và trả ngày, nguồn, số ngày', () => {
    const r = foreignInfo({ currency: 'USD' }, 125000, [rate()], '2026-12-05', cfg)!;
    expect(r.convertedMinor).toBe(31_725_000); // 1.250,00 USD × 25.380
    expect(r.rate).toEqual({ value: '25380', asOf: '2026-12-01', source: 'manual', ageDays: 4 });
  });
  it('thiếu tỷ giá: không quy đổi, không đoán', () => {
    expect(foreignInfo({ currency: 'USD' }, 125000, [], '2026-12-05', cfg)).toEqual({});
    expect(foreignInfo({ currency: 'USD' }, 125000, [rate({ asOf: '2027-01-01' })], '2026-12-05', cfg)).toEqual({});
  });
});

import type { Account } from '@pfm/domain';
import { currencyBreakdown } from '../src/logic/accountsVm';
const acc = (id: string, currency: string, openingMinor: number, archived = false) => ({ id, currency, openingMinor, archived }) as Account;
describe('tổng quy đổi theo tiền tệ', () => {
  const accounts = [acc('v', 'VND', 216_875_000), acc('u', 'USD', 125000), acc('e', 'EUR', 80000), acc('x', 'USD', 999, true)];
  it('quy đổi, thiếu tỷ giá thì loại khỏi tổng và liệt kê', () => {
    const r = currencyBreakdown(accounts, [], [rate()], '2026-12-05', cfg);
    expect(r.rows.map((x) => [x.currency, x.status, x.convertedMinor])).toEqual([
      ['VND', 'base', 216_875_000],
      ['USD', 'ok', 31_725_000],
      ['EUR', 'missing', undefined],
    ]);
    expect(r.totalMinor).toBe(248_600_000);
    expect(r.missing).toEqual(['EUR']);
    expect(r.asOf).toBe('2026-12-01');
  });
  it('tỷ giá tự động quá cũ: nhãn stale nhưng vẫn quy đổi', () => {
    const r = currencyBreakdown(accounts, [], [rate({ source: 'auto', asOf: '2026-11-20' })], '2026-12-05', cfg);
    expect(r.rows[1]).toMatchObject({ status: 'stale', ageDays: 15, convertedMinor: 31_725_000 });
  });
  it('bỏ tài khoản lưu trữ', () => {
    expect(currencyBreakdown(accounts, [], [rate()], '2026-12-05', cfg).rows[1]!.accountCount).toBe(1);
  });
});
