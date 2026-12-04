import { describe, expect, it } from 'vitest';
import {
  add,
  assertAmount,
  convert,
  convertInverse,
  DomainError,
  findRate,
  money,
  sub,
  suggestCrossAmount,
  type FxRate,
} from '../src';
import { cfg } from './fixtures';

const usdVnd = (rate: string): FxRate => ({
  from: 'USD',
  to: 'VND',
  rate,
  asOf: '2026-12-01',
  source: 'manual',
});
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};

describe('money', () => {
  it('quy đổi 1.250,00 USD × 25.380 = 31.725.000 ₫', () => {
    expect(convert(money(125000, 'USD'), usdVnd('25380'), cfg)).toEqual({
      minor: 31_725_000,
      currency: 'VND',
    });
  });
  it('làm tròn nửa lên, không dùng số thực', () => {
    expect(convert(money(1, 'USD'), usdVnd('25380.5'), cfg).minor).toBe(254); // 0,01 USD = 253,805 → 254
    expect(convert(money(-1, 'USD'), usdVnd('25380.5'), cfg).minor).toBe(-254);
  });
  it('quy đổi ngược VND → USD theo số chữ số thập phân', () => {
    const r: FxRate = {
      from: 'VND',
      to: 'USD',
      rate: '0.0000394',
      asOf: '2026-12-01',
      source: 'auto',
    };
    expect(convert(money(25_380_000, 'VND'), r, cfg).minor).toBe(99_997); // 25.380.000 × 0,0000394 = 999,972 USD
  });
  it('từ chối cộng trực tiếp hai tiền tệ (GEC-010)', () => {
    expect(code(() => add(money(1, 'VND'), money(1, 'USD')))).toBe('currency_mismatch');
    expect(sub(money(5, 'VND'), money(2, 'VND')).minor).toBe(3);
  });
  it('kiểm tra số tiền: 0, âm, quá lớn, không nguyên (GEC-001..003)', () => {
    expect(code(() => assertAmount(0, cfg))).toBe('amount_zero');
    expect(code(() => assertAmount(-1, cfg))).toBe('amount_negative');
    expect(code(() => assertAmount(cfg.maxAmountMinor + 1, cfg))).toBe('amount_too_large');
    expect(code(() => assertAmount(1.5, cfg))).toBe('amount_not_integer');
    expect(code(() => assertAmount(0, cfg, false))).toBeUndefined();
  });
  it('tiền tệ chưa hỗ trợ bị từ chối', () => {
    const r: FxRate = { from: 'JPY', to: 'VND', rate: '170', asOf: '2026-12-01', source: 'manual' };
    expect(code(() => convert(money(1, 'JPY'), r, cfg))).toBe('invalid_input');
  });
});

describe('tỷ giá: chọn bản hiệu lực và quy đổi ngược', () => {
  it('cùng ngày hiệu lực thì bản nhập sau thắng (sửa tỷ giá nhập nhầm); ngày mới hơn luôn thắng; ngày tương lai bị bỏ qua', () => {
    const r = (rate: string, asOf: string): FxRate => ({
      from: 'USD',
      to: 'VND',
      rate,
      asOf,
      source: 'manual',
    });
    expect(
      findRate([r('2538', '2026-12-01'), r('25380', '2026-12-01')], 'USD', 'VND', '2026-12-04')
        ?.rate,
    ).toBe('25380');
    expect(
      findRate([r('25380', '2026-12-03'), r('1', '2026-12-01')], 'USD', 'VND', '2026-12-04')?.rate,
    ).toBe('25380');
    expect(
      findRate([r('1', '2026-12-01'), r('25380', '2026-12-09')], 'USD', 'VND', '2026-12-04')?.rate,
    ).toBe('1');
  });
  it('quy đổi ngược 31.725.000 ₫ → 1.250,00 USD và gợi ý số tiền nhận qua tiền tệ gốc', () => {
    expect(convertInverse(money(31_725_000, 'VND'), usdVnd('25380'), cfg)).toEqual({
      minor: 125_000,
      currency: 'USD',
    });
    const rates = [usdVnd('25000')];
    expect(suggestCrossAmount(100_000, 'USD', 'VND', rates, '2026-12-04', cfg)).toBe(25_000_000);
    expect(suggestCrossAmount(25_000_000, 'VND', 'USD', rates, '2026-12-04', cfg)).toBe(100_000);
    expect(suggestCrossAmount(5, 'VND', 'VND', rates, '2026-12-04', cfg)).toBe(5);
    expect(suggestCrossAmount(100_000, 'USD', 'VND', [], '2026-12-04', cfg)).toBeNull();
  });
});
