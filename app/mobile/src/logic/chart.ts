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
