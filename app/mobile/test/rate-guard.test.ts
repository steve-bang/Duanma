import { describe, expect, it } from 'vitest';
import { suspiciousRateChange } from '../src/logic/rateInput';

describe('cảnh báo tỷ giá nhập nhầm', () => {
  it('chỉ hỏi lại khi lệch quá ngưỡng so với tỷ giá trước', () => {
    expect(suspiciousRateChange('25000', '25500', 30)).toBe(false);
    expect(suspiciousRateChange('25000', '2500', 30)).toBe(true); // thiếu một số 0
    expect(suspiciousRateChange('25000', '250000', 30)).toBe(true);
    expect(suspiciousRateChange(undefined, '2500', 30)).toBe(false); // lần đầu không có gì để so
  });
});
