/**
 * Mục đích: tính toán ngày dạng chuỗi YYYY-MM-DD (không phụ thuộc múi giờ máy).
 * Quy tắc liên quan: GBR-007, GEC-008, GEC-009, REC-BR-002 (ngày cuối tháng), BUD-BR-002 (tháng lịch).
 * Phụ thuộc: không.
 */
export type ISODate = string;

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Phân tích chuỗi ngày hợp lệ; ném lỗi nếu sai định dạng hoặc ngày không tồn tại. */
export function parseDate(d: ISODate): { y: number; m: number; day: number } {
  const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!x) throw new Error(`bad date ${d}`);
  const y = Number(x[1]);
  const m = Number(x[2]);
  const day = Number(x[3]);
  if (m < 1 || m > 12 || day < 1 || day > daysInMonth(y, m)) throw new Error(`bad date ${d}`);
  return { y, m, day };
}

/** Ghép năm, tháng, ngày thành chuỗi. */
export function fmt(y: number, m: number, day: number): ISODate {
  return `${pad(y, 4)}-${pad(m)}-${pad(day)}`;
}

/** Số ngày trong tháng (m từ 1 đến 12). */
export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/** Cộng/trừ số ngày. */
export function addDays(d: ISODate, n: number): ISODate {
  const { y, m, day } = parseDate(d);
  const t = new Date(Date.UTC(y, m - 1, day + n));
  return fmt(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

/**
 * Cộng số tháng, giữ ngày neo `anchorDay`; nếu tháng đích ngắn hơn thì dùng ngày cuối tháng.
 * Ví dụ: neo 31, từ 2026-01 cộng 1 tháng → 2026-02-28.
 */
export function addMonthsAnchored(d: ISODate, n: number, anchorDay?: number): ISODate {
  const p = parseDate(d);
  const anchor = anchorDay ?? p.day;
  const idx = p.y * 12 + (p.m - 1) + n;
  const y = Math.floor(idx / 12);
  const m = (idx % 12) + 1;
  return fmt(y, m, Math.min(anchor, daysInMonth(y, m)));
}

/** Số ngày từ a đến b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  const pa = parseDate(a);
  const pb = parseDate(b);
  return Math.round(
    (Date.UTC(pb.y, pb.m - 1, pb.day) - Date.UTC(pa.y, pa.m - 1, pa.day)) / 86_400_000,
  );
}

/** Khóa tháng "YYYY-MM" của một ngày. */
export function monthKey(d: ISODate): string {
  return d.slice(0, 7);
}

/** Ngày đầu và cuối của một tháng lịch "YYYY-MM". */
export function monthRange(key: string): { start: ISODate; end: ISODate } {
  const x = /^(\d{4})-(\d{2})$/.exec(key);
  if (!x) throw new Error(`bad month ${key}`);
  const y = Number(x[1]);
  const m = Number(x[2]);
  return { start: fmt(y, m, 1), end: fmt(y, m, daysInMonth(y, m)) };
}

/** Cộng/trừ số tháng cho khóa tháng. */
export function addMonthKey(key: string, n: number): string {
  return monthKey(addMonthsAnchored(`${key}-01`, n, 1));
}

/** Ngày d có nằm trong [start, end] (so sánh chuỗi an toàn vì cùng định dạng). */
export function inRange(d: ISODate, start: ISODate, end: ISODate): boolean {
  return d >= start && d <= end;
}
