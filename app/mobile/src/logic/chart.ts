/**
 * Mục đích: tính chiều cao cột cho biểu đồ cột (giá trị có thể âm) — logic thuần.
 * Quy tắc liên quan: GBR-013 (hiển thị âm rõ ràng), 4.8 (truy cập: luôn kèm văn bản tóm tắt). Phụ thuộc: không.
 */
export interface BarGeom {
  /** Chiều cao phần dương (px), tính từ đường gốc đi lên. */
  up: number;
  /** Chiều cao phần âm (px), tính từ đường gốc đi xuống. */
  down: number;
}
export interface ChartLayout {
  bars: BarGeom[];
  /** Chiều cao vùng dương và vùng âm (px); vùng âm = 0 khi không có giá trị âm. */
  upArea: number;
  downArea: number;
}

/**
 * Dựng hình học cột. Mọi cột dùng chung một thang (theo |giá trị| lớn nhất) để so sánh được.
 * @param height tổng chiều cao vùng vẽ (px)
 * @returns cột có chiều cao >= 1px nếu giá trị khác 0 (để cột nhỏ vẫn thấy được); dữ liệu rỗng hoặc toàn 0 → cột 0
 */
export function barLayout(values: number[], height: number): ChartLayout {
  const hasNeg = values.some((v) => v < 0);
  const hasPos = values.some((v) => v > 0);
  const maxUp = Math.max(0, ...values);
  const maxDown = Math.max(0, ...values.map((v) => -v));
  const total = maxUp + maxDown;
  if (total === 0) return { bars: values.map(() => ({ up: 0, down: 0 })), upArea: height, downArea: 0 };
  // Vùng dương/âm chia theo tỷ lệ biên độ để cùng một thang; mỗi vùng có ít nhất 1/5 chiều cao nếu có dữ liệu.
  let upArea = hasPos ? Math.round((height * maxUp) / total) : 0;
  let downArea = hasNeg ? height - upArea : 0;
  if (hasPos && hasNeg) {
    const minArea = Math.round(height / 5);
    upArea = Math.max(minArea, Math.min(height - minArea, upArea));
    downArea = height - upArea;
  } else {
    upArea = hasPos ? height : 0;
    downArea = hasNeg ? height : 0;
  }
  const scale = Math.max(maxUp / Math.max(1, upArea), maxDown / Math.max(1, downArea));
  const px = (v: number) => (v === 0 ? 0 : Math.max(1, Math.round(Math.abs(v) / scale)));
  return {
    bars: values.map((v) => ({ up: v > 0 ? px(v) : 0, down: v < 0 ? px(v) : 0 })),
    upArea: hasPos ? upArea : 0,
    downArea,
  };
}

export interface LineLayout {
  /** Đường nét liền (thực tế) và nét đứt (dự báo, nối từ điểm cuối của thực tế), dạng chuỗi path SVG. */
  actual: string;
  forecast: string;
  /** Vùng tô dưới đường dự báo. */
  area: string;
  today: { x: number; y: number } | null;
  /** Vị trí đường số 0 nếu giá trị đi qua 0; null nếu toàn dương hoặc toàn âm. */
  zeroY: number | null;
}

/**
 * Hình học biểu đồ đường: thực tế rồi dự báo trên cùng một thang (logic thuần).
 * @param actual số dư thực tế, kết thúc ở hôm nay (có thể rỗng)
 * @param forecast số dư dự báo từ ngày mai
 */
export function lineLayout(actual: number[], forecast: number[], width: number, height: number, pad = 8, fillActual = false): LineLayout {
  const all = [...actual, ...forecast];
  if (all.length === 0) return { actual: '', forecast: '', area: '', today: null, zeroY: null };
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const x = (i: number) => (all.length === 1 ? width / 2 : pad + (i * (width - 2 * pad)) / (all.length - 1));
  const y = (v: number) => pad + ((hi - v) * (height - 2 * pad)) / span;
  const pt = (i: number) => `${x(i).toFixed(1)} ${y(all[i]!).toFixed(1)}`;
  const n1 = actual.length;
  const seg = (from: number, to: number) => (to < from ? '' : Array.from({ length: to - from + 1 }, (_, k) => `${k === 0 ? 'M' : 'L'}${pt(from + k)}`).join(' '));
  const fcStart = n1 > 0 ? n1 - 1 : 0;
  const fc = forecast.length > 0 ? seg(fcStart, all.length - 1) : '';
  const bottom = (height - pad).toFixed(1);
  const act = seg(0, n1 - 1);
  const area = fillActual && act ? `${act} L${x(n1 - 1).toFixed(1)} ${bottom} L${x(0).toFixed(1)} ${bottom} Z` : fc ? `${fc} L${x(all.length - 1).toFixed(1)} ${bottom} L${x(fcStart).toFixed(1)} ${bottom} Z` : '';
  return {
    actual: act,
    forecast: fc,
    area,
    today: n1 > 0 ? { x: x(n1 - 1), y: y(all[n1 - 1]!) } : null,
    zeroY: lo < 0 && hi > 0 ? y(0) : null,
  };
}
