/**
 * Mục đích: dựng tên file và nội dung văn bản cho bản xuất dữ liệu — logic thuần.
 * Quy tắc liên quan: canvas 14.3 Dữ liệu. Phụ thuộc: không.
 */

/** Tên file xuất, chỉ gồm chữ, số, gạch và chấm: `pfm-export-YYYY-MM-DD.json`. */
export function exportFileName(nowIso: string): string {
  return `pfm-export-${nowIso.slice(0, 10)}.json`;
}

/** Nội dung JSON dễ đọc (thụt 2 khoảng trắng). */
export function exportText(data: Record<string, unknown>): string {
  return JSON.stringify(data, null, 2);
}
