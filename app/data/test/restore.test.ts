import { describe, expect, it } from 'vitest';
import { DomainError } from '@pfm/domain';
import { exportUserData, parseBackup, PlanService, Repos, restoreUserData } from '../src';
import { cfg, newId, setup } from './helpers';

const M = 1_000_000;
const NOW = '2026-12-04T05:00:00.000Z';
const codeOf = (fn: () => unknown): string | undefined => {
  try {
    fn();
  } catch (e) {
    return (e as DomainError).message.replace('invalid_input: ', '');
  }
  return undefined;
};

function source() {
  const s = setup();
  const bank = s.ledger.createAccount({
    name: 'Bank',
    kind: 'bank',
    currency: 'VND',
    openingMinor: 10 * M,
  });
  const food = s.ledger.createCategory({ name: 'Ăn uống', type: 'expense' });
  const t1 = s.ledger.createTxn({
    type: 'expense',
    accountId: bank.id,
    categoryId: food.id,
    amountMinor: M,
    date: '2026-12-01',
  });
  const t2 = s.ledger.createTxn({
    type: 'expense',
    accountId: bank.id,
    categoryId: food.id,
    amountMinor: 2 * M,
    date: '2026-12-02',
  });
  s.ledger.deleteTxn(t2.id, t2.version);
  const plan = new PlanService(s.repos, cfg, s.clk, newId);
  const g = plan.createGoal({ name: 'Xe', targetMinor: 50 * M });
  plan.contribute(g.id, 5 * M, '2026-12-03');
  const backup = JSON.parse(JSON.stringify(exportUserData(s.repos, NOW)));
  return { s, backup, t1, t2 };
}
const strip = (d: Record<string, unknown>) => ({ ...d, exportedAt: undefined });

describe('khôi phục từ bản sao lưu', () => {
  it('khôi phục vào máy trống cho ra đúng bản xuất ban đầu (kể cả giao dịch đã xóa mềm)', () => {
    const { backup } = source();
    const t = setup();
    const r = restoreUserData(t.db, t.repos, 'u1', parseBackup(JSON.stringify(backup)), NOW);
    expect(r.counts.accounts.add).toBe(1);
    expect(r.counts.transactions.add).toBe(2);
    expect(strip(exportUserData(t.repos, NOW))).toEqual(strip(backup));
    expect([...t.ledger.balances().values()]).toEqual([9 * M]);
  });

  it('chạy lại không nhân đôi: mọi bản ghi được giữ nguyên', () => {
    const { backup } = source();
    const t = setup();
    restoreUserData(t.db, t.repos, 'u1', backup, NOW);
    const r = restoreUserData(t.db, t.repos, 'u1', backup, NOW);
    expect(Object.values(r.counts).every((c) => c.add === 0)).toBe(true);
    expect(r.counts.transactions.skip).toBe(2);
    expect(t.repos.listTxns({}, true).length).toBe(2);
  });

  it('chỉ thêm phần thiếu, không ghi đè bản ghi đang có', () => {
    const { backup, t1 } = source();
    const t = setup();
    restoreUserData(t.db, t.repos, 'u1', backup, NOW);
    t.db.run('UPDATE transactions SET description=? WHERE id=?', ['sửa sau', t1.id]);
    t.db.run('DELETE FROM goal_contributions');
    const r = restoreUserData(t.db, t.repos, 'u1', backup, NOW);
    expect(r.counts.goalContributions.add).toBe(1);
    expect(t.repos.getTxn(t1.id)?.description).toBe('sửa sau');
  });

  it('xem trước không ghi gì', () => {
    const { backup } = source();
    const t = setup();
    const r = restoreUserData(t.db, t.repos, 'u1', backup, NOW, true);
    expect(r.counts.transactions.add).toBe(2);
    expect(t.repos.listAccounts()).toEqual([]);
  });

  it('gán dữ liệu cho người dùng hiện tại dù tệp ghi userId khác', () => {
    const { backup } = source();
    const t = setup();
    for (const a of backup.accounts) a.userId = 'u1';
    for (const x of backup.transactions) x.userId = 'u1';
    restoreUserData(t.db, new Repos(t.db, 'u2'), 'u2', backup, NOW);
    expect(t.db.all('SELECT DISTINCT user_id FROM accounts')).toEqual([{ user_id: 'u2' }]);
    expect(new Repos(t.db, 'u1').listAccounts()).toEqual([]);
  });

  it('từ chối khi mã bản ghi đã thuộc người dùng khác, không đổi gì', () => {
    const { s, backup } = source();
    const other = new Repos(s.db, 'u2');
    expect(codeOf(() => restoreUserData(s.db, other, 'u2', backup, NOW))).toBe('conflict');
    expect(other.listAccounts()).toEqual([]);
  });

  it('tệp hỏng ở nhóm sau thì hoàn tác cả nhóm trước (nguyên tử)', () => {
    const { backup } = source();
    backup.goalContributions[0].goalId = 'khong-ton-tai';
    const t = setup();
    expect(codeOf(() => restoreUserData(t.db, t.repos, 'u1', backup, NOW))).toBe('corrupt');
    expect(t.repos.listAccounts()).toEqual([]);
    expect(t.repos.listTxns({}, true)).toEqual([]);
  });

  it('từ chối giao dịch tham chiếu tài khoản không có, số tiền không nguyên, mã trùng trong tệp', () => {
    const t = setup();
    const mk = (f: (b: ReturnType<typeof source>['backup']) => void) => {
      const { backup } = source();
      f(backup);
      return codeOf(() => restoreUserData(t.db, t.repos, 'u1', backup, NOW));
    };
    expect(mk((b) => (b.transactions[0].accountId = 'x'))).toBe('corrupt');
    expect(mk((b) => (b.transactions[0].amountMinor = 1.5))).toBe('corrupt');
    expect(mk((b) => b.accounts.push(b.accounts[0]))).toBe('corrupt');
    expect(mk((b) => (b.accounts = 'abc'))).toBe('corrupt');
    expect(t.repos.listAccounts()).toEqual([]);
  });

  it('phân tích tệp: không phải JSON, không phải bản sao lưu, phiên bản mới hơn', () => {
    expect(codeOf(() => parseBackup('xin chào'))).toBe('not_json');
    expect(codeOf(() => parseBackup('{"a":1}'))).toBe('not_backup');
    expect(codeOf(() => parseBackup('[]'))).toBe('not_backup');
    expect(codeOf(() => parseBackup('{"schema":99}'))).toBe('newer_version');
    expect(parseBackup('{"schema":1}').schema).toBe(1);
  });
});
