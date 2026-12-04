/**
 * Mục đích: sinh khóa chính UUID v7 (sắp xếp theo thời gian).
 * Quy tắc liên quan: DM (khóa chính UUID v7).
 * Phụ thuộc: không. Nguồn ngẫu nhiên và thời gian được truyền vào để dễ kiểm thử.
 */
export function uuidv7(nowMs: number, rand: (n: number) => Uint8Array): string {
  const b = new Uint8Array(16);
  b.set(rand(10), 6);
  const t = BigInt(nowMs);
  for (let i = 0; i < 6; i++) b[i] = Number((t >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x70;
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
