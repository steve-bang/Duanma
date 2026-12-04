import { describe, expect, it } from 'vitest';
import { barLayout } from '../src/logic/chart';

describe('biểu đồ cột', () => {
  it('toàn dương: dùng hết chiều cao, cột lớn nhất = chiều cao, tỷ lệ đúng', () => {
    const r = barLayout([100, 50, 0], 100);
    expect(r.bars.map((b) => b.up)).toEqual([100, 50, 0]);
    expect(r.downArea).toBe(0);
    expect(r.upArea).toBe(100);
  });
  it('có âm: cột âm đi xuống, cùng một thang với cột dương', () => {
    const r = barLayout([100, -100], 100);
    expect(r.upArea + r.downArea).toBe(100);
    expect(r.bars[0]!.up).toBe(r.bars[1]!.down);
    expect(r.bars[0]!.down).toBe(0);
    expect(r.bars[1]!.up).toBe(0);
  });
  it('toàn âm: vùng âm dùng hết chiều cao', () => {
    const r = barLayout([-10, -5], 80);
    expect(r.upArea).toBe(0);
    expect(r.bars.map((b) => b.down)).toEqual([80, 40]);
  });
  it('giá trị nhỏ vẫn có ít nhất 1px; rỗng hoặc toàn 0 không lỗi', () => {
    expect(barLayout([1_000_000, 1], 100).bars[1]!.up).toBe(1);
    expect(barLayout([], 100).bars).toEqual([]);
    expect(barLayout([0, 0], 100).bars).toEqual([
      { up: 0, down: 0 },
      { up: 0, down: 0 },
    ]);
  });
  it('lệch lớn giữa dương và âm: vùng nhỏ không bị nén dưới 1/5 chiều cao', () => {
    const r = barLayout([1000, -10], 100);
    expect(r.downArea).toBeGreaterThanOrEqual(20);
    expect(r.bars[1]!.down).toBeGreaterThanOrEqual(1);
  });
});
