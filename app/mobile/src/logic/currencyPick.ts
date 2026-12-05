/**
 * Mục đích: lọc danh sách tiền tệ theo ô tìm (mã hoặc tên, không phân biệt hoa thường và dấu) — logic thuần.
 * Quy tắc: CUR-BR-001 (danh sách tiền tệ lấy từ cấu hình). Phụ thuộc: @pfm/config (kiểu).
 */
import type { CurrencyDef } from '@pfm/config';

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();

/** Tiền tệ khớp `query` (rỗng = tất cả); tiền tệ gốc luôn đứng đầu, còn lại giữ thứ tự cấu hình. */
export function filterCurrencies(list: CurrencyDef[], query: string, base: string): CurrencyDef[] {
  const q = fold(query);
  const hit = list.filter((c) => q === '' || fold(c.code).includes(q) || fold(c.name).includes(q));
  return [...hit.filter((c) => c.code === base), ...hit.filter((c) => c.code !== base)];
}
