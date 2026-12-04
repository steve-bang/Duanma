/** Mục đích: bộ điều hợp SqlDriver trên node:sqlite (chỉ dùng cho test; app dùng expo-sqlite). */
import { createRequire } from 'node:module';
import type { DatabaseSync as Db } from 'node:sqlite';
import { defaultConfig } from '@pfm/config';
import { uuidv7 } from '@pfm/domain';
import {
  migrate,
  Repos,
  LedgerService,
  RecurringService,
  type SqlDriver,
  type SqlValue,
} from '../src';

// Nạp qua require để Vite không xử lý `node:sqlite`.
const { DatabaseSync } = createRequire(import.meta.url)(
  'node:sqlite',
) as typeof import('node:sqlite');

export function memoryDriver(): SqlDriver {
  const db: Db = new DatabaseSync(':memory:');
  let depth = 0;
  return {
    run: (sql, p = []) => ({ changes: Number(db.prepare(sql).run(...(p as never[])).changes) }),
    all: <T>(sql: string, p: SqlValue[] = []) => db.prepare(sql).all(...(p as never[])) as T[],
    exec: (sql) => db.exec(sql),
    transaction<T>(fn: () => T): T {
      if (depth > 0) return fn(); // lồng nhau dùng chung giao dịch ngoài cùng
      depth++;
      db.exec('BEGIN');
      try {
        const r = fn();
        db.exec('COMMIT');
        return r;
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      } finally {
        depth--;
      }
    },
  };
}

export const cfg = { ...defaultConfig, passwordHashIterations: 1000 };
let seq = 0;
export const newId = () =>
  uuidv7(1_700_000_000_000 + ++seq, (n) => crypto.getRandomValues(new Uint8Array(n)));
export const clock = (iso = '2026-12-04T03:00:00.000Z') => {
  let d = new Date(iso);
  return { now: () => d, set: (x: string) => (d = new Date(x)) };
};

/** Dựng môi trường: DB, người dùng, repos và các dịch vụ. */
export function setup(userId = 'u1') {
  const db = memoryDriver();
  migrate(db);
  const now = '2026-12-04T00:00:00.000Z';
  for (const u of [userId, 'u2'])
    db.run(
      'INSERT INTO users (id,email,password_hash,version,created_at,updated_at) VALUES (?,?,?,1,?,?)',
      [u, `${u}@x.vn`, 'x', now, now],
    );
  const clk = clock();
  const repos = new Repos(db, userId);
  const ledger = new LedgerService(repos, cfg, clk, newId);
  const recurring = new RecurringService(repos, ledger, cfg, clk, newId);
  return { db, repos, ledger, recurring, clk };
}
