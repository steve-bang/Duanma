/**
 * Mục đích: đọc tỷ giá người dùng gõ (định dạng Việt: chấm ngăn nghìn, phẩy thập phân) → chuỗi thập phân chuẩn.
 * Quy tắc liên quan: CUR-BR-003 (tỷ giá nhập tay), GEC-010.
 * Phụ thuộc: không.
 */

/** "25.380,5" → "25380.5"; null nếu rỗng, sai định dạng hoặc <= 0. */
export function parseRateInput(text: string): string | null {
  const t = text.trim().replace(/\s/g, '');
  const m = /^(\d[\d.]*)(?:,(\d{1,6}))?$/.exec(t);
  if (!m) return null;
  const out = `${(m[1] ?? '').replace(/\./g, '')}${m[2] ? `.${m[2]}` : ''}`;
  return Number(out) > 0 ? out : null;
}

/** "25380.5" → "25.380,5" để hiển thị. */
export function formatRate(rate: string): string {
  const [i = '', f] = rate.split('.');
  return `${i.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${f ? `,${f}` : ''}`;
}

/** Tỷ giá mới lệch quá `pct` phần trăm so với tỷ giá trước (nếu có) — nên hỏi lại để bắt lỗi gõ nhầm (ví dụ thiếu một số 0). */
export function suspiciousRateChange(prev: string | undefined, next: string, pct: number): boolean {
  const p = Number(prev);
  const n = Number(next);
  if (!prev || !(p > 0) || !(n > 0)) return false;
  return (Math.abs(n - p) / p) * 100 > pct;
}
