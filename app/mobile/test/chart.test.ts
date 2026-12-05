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

import { lineLayout } from '../src/logic/chart';
describe('biểu đồ đường', () => {
  it('rỗng: không vẽ gì', () => {
    expect(lineLayout([], [], 100, 50)).toEqual({ actual: '', forecast: '', area: '', today: null, zeroY: null });
  });
  it('điểm cao nhất ở trên, thấp nhất ở dưới, hôm nay là điểm cuối thực tế', () => {
    const r = lineLayout([0, 50], [100], 100, 100, 0);
    expect(r.actual).toBe('M0.0 100.0 L50.0 50.0');
    expect(r.forecast).toBe('M50.0 50.0 L100.0 0.0');
    expect(r.today).toEqual({ x: 50, y: 50 });
    expect(r.zeroY).toBeNull();
  });
  it('chỉ có dự báo: nét dự báo bắt đầu từ điểm đầu, không có hôm nay', () => {
    const r = lineLayout([], [10, 20], 100, 100, 0);
    expect(r.actual).toBe('');
    expect(r.forecast.startsWith('M0.0')).toBe(true);
    expect(r.today).toBeNull();
  });
  it('đi qua 0: có đường số 0', () => {
    expect(lineLayout([10], [-10], 100, 100, 0).zeroY).toBe(50);
  });
});

describe('lineLayout fillActual', () => {
  it('tô vùng dưới đường thực tế khi không có dự báo', () => {
    const g = lineLayout([1, 3, 2], [], 100, 50, 8, true);
    expect(g.area.startsWith('M')).toBe(true);
    expect(g.area.endsWith('Z')).toBe(true);
    expect(lineLayout([1, 3, 2], [], 100, 50).area).toBe('');
  });
});
