/**
 * Mục đích: giao diện truy cập SQL đồng bộ, cho phép dùng SQLite cục bộ (Expo, node:sqlite khi test)
 * và sau này thay bằng API/PostgreSQL mà không đổi domain hay dịch vụ.
 * Quy tắc liên quan: NFR-04 (không mất/nhân đôi giao dịch), TXN-EC-008 (sửa Transfer trong cùng giao dịch DB).
 * Phụ thuộc: không.
 */
export type SqlValue = string | number | bigint | null;

export interface SqlDriver {
  /** Chạy câu lệnh ghi; trả số dòng bị ảnh hưởng. */
  run(sql: string, params?: SqlValue[]): { changes: number };
  /** Chạy truy vấn đọc, trả mảng dòng. */
  all<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): T[];
  /** Chạy nhiều câu lệnh (dùng cho migration). */
  exec(sql: string): void;
  /** Chạy `fn` trong một giao dịch DB; lỗi thì hoàn tác toàn bộ. */
  transaction<T>(fn: () => T): T;
}
