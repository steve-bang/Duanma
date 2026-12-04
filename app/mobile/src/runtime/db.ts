/**
 * Mục đích: bộ điều hợp SqlDriver trên expo-sqlite (đồng bộ) và khởi tạo cơ sở dữ liệu cục bộ.
 * Quy tắc liên quan: NFR-04 (giao dịch DB nguyên tử), GBR-001/002 (ràng buộc khóa ngoại).
 * Phụ thuộc: expo-sqlite, @pfm/data.
 */
import { openDatabaseSync } from 'expo-sqlite';
import { migrate, type SqlDriver, type SqlValue } from '@pfm/data';

let driver: SqlDriver | null = null;

/** Mở (một lần) và migrate cơ sở dữ liệu; tên file cục bộ là cấu hình của runtime. */
export function getDriver(fileName = 'pfm.db'): SqlDriver {
  if (driver) return driver;
  const db = openDatabaseSync(fileName);
  db.execSync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
  let depth = 0;
  driver = {
    run: (sql, p: SqlValue[] = []) => ({ changes: db.runSync(sql, p as never[]).changes }),
    all: <T>(sql: string, p: SqlValue[] = []) => db.getAllSync(sql, p as never[]) as T[],
    exec: (sql) => db.execSync(sql),
    transaction<T>(fn: () => T): T {
      if (depth > 0) return fn(); // lồng nhau dùng chung giao dịch ngoài cùng
      depth++;
      try {
        let out!: T;
        db.withTransactionSync(() => {
          out = fn();
        });
        return out;
      } finally {
        depth--;
      }
    },
  };
  migrate(driver);
  return driver;
}
