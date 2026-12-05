import { describe, expect, it } from 'vitest';
import { defaultConfig } from '@pfm/config';
import { filterCurrencies } from '../src/logic/currencyPick';

const list = [
  ...defaultConfig.currencies,
  { code: 'JPY', exponent: 0, symbol: '¥', name: 'Yên Nhật' },
];
describe('ô tìm tiền tệ', () => {
  it('rỗng: tất cả, tiền tệ gốc đứng đầu', () => {
    const r = filterCurrencies([list[1]!, list[0]!, list[2]!], '', 'VND');
    expect(r.map((c) => c.code)).toEqual(['VND', 'USD', 'EUR']);
  });
  it('tìm theo mã, không phân biệt hoa thường', () => {
    expect(filterCurrencies(list, 'usd', 'VND').map((c) => c.code)).toEqual(['USD']);
  });
  it('tìm theo tên, bỏ dấu', () => {
    expect(filterCurrencies(list, 'yen nhat', 'VND').map((c) => c.code)).toEqual(['JPY']);
    expect(filterCurrencies(list, 'dong', 'VND').map((c) => c.code)).toEqual(['VND']);
  });
  it('không khớp: rỗng', () => {
    expect(filterCurrencies(list, 'zzz', 'VND')).toEqual([]);
  });
});
