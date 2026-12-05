import { describe, expect, it } from 'vitest';
import { rateStatus } from '../src/logic/rateInput';

describe('nhãn trạng thái tỷ giá', () => {
  it('chưa có tỷ giá', () => expect(rateStatus(undefined, 0, 7)).toEqual({ kind: 'none' }));
  it('tự động trong ngưỡng = mới; quá ngưỡng = cũ N ngày', () => {
    expect(rateStatus({ source: 'auto' }, 7, 7)).toEqual({ kind: 'new' });
    expect(rateStatus({ source: 'auto' }, 8, 7)).toEqual({ kind: 'stale', days: 8 });
  });
  it('nhập tay không bao giờ cũ nhưng nhắc khi quá ngưỡng', () => {
    expect(rateStatus({ source: 'manual' }, 3, 7)).toEqual({ kind: 'manual' });
    expect(rateStatus({ source: 'manual' }, 30, 7)).toEqual({ kind: 'manual', oldDays: 30 });
  });
});
