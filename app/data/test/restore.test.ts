import { describe, expect, it } from 'vitest';
import { DomainError } from '@pfm/domain';
import { exportUserData, parseBackup, PlanService, Repos, restoreUserData } from '../src';
import { cfg, newId, setup } from './helpers';

type Row = Record<string, unknown>;
type Many = [Row, ...Row[]];
type Doc = Record<
  'accounts' | 'categories' | 'transactions' | 'goals' | 'goalContributions',
  Many
> &
  Record<'budgets' | 'fxRates', Row[]>;
const must = <T>(v: T | undefined): T => {
  if (v === undefined) throw new Error('thiếu dữ liệu thử');
  return v;
};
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

describe('kiểm tra nội dung tệp sao lưu (D-70)', () => {
  const rules = { currencies: ['VND', 'USD'], nameMaxLength: 40 };
  /** Sửa một bản sao của bản xuất rồi khôi phục vào máy trống; trả về mã lỗi hoặc undefined nếu được nhận. */
  const tryMutated = (mut: (d: Doc) => void) => {
    const { backup } = source();
    const d = JSON.parse(JSON.stringify(backup));
    mut(d);
    const t = setup();
    const before = JSON.stringify(exportUserData(t.repos, NOW));
    const code = codeOf(() => restoreUserData(t.db, t.repos, 'u1', d, NOW, false, rules));
    if (code) expect(JSON.stringify(exportUserData(t.repos, NOW))).toBe(before); // lỗi thì không đổi gì
    return code;
  };
  const bad: [string, (d: Doc) => void][] = [
    ['loại tài khoản lạ', (d) => (d.accounts[0].kind = 'foo')],
    ['tiền tệ không hỗ trợ', (d) => (d.accounts[0].currency = 'ZZZ')],
    ['số dư đầu kỳ âm', (d) => (d.accounts[0].openingMinor = -1)],
    ['tên tài khoản trống', (d) => (d.accounts[0].name = '   ')],
    ['tên tài khoản quá dài', (d) => (d.accounts[0].name = 'x'.repeat(41))],
    ['loại danh mục lạ', (d) => (must(d.categories.find((c: Row) => c.userId)).type = 'transfer')],
    ['giao dịch số tiền âm', (d) => (d.transactions[0].amountMinor = -5)],
    ['giao dịch số tiền 0', (d) => (d.transactions[0].amountMinor = 0)],
    ['giao dịch ngày không có thật', (d) => (d.transactions[0].date = '2026-02-31')],
    ['giao dịch ngày là chữ', (d) => (d.transactions[0].date = 'hôm qua')],
    ['giao dịch loại lạ', (d) => (d.transactions[0].type = 'gift')],
    ['chi không có danh mục', (d) => delete d.transactions[0].categoryId],
    [
      'hoàn tiền trỏ giao dịch gốc không có',
      (d) =>
        d.transactions.push({ ...d.transactions[0], id: 'r1', type: 'refund', refundOfId: 'nope' }),
    ],
    ['phí trỏ giao dịch chính không có', (d) => (d.transactions[0].feeOfId = 'nope')],
    [
      'điều chỉnh delta 0',
      (d) =>
        d.transactions.push({
          ...d.transactions[0],
          id: 'a1',
          type: 'adjustment',
          deltaMinor: 0,
          reason: 'x',
        }),
    ],
    [
      'trả nợ khoản nợ không có',
      (d) =>
        d.transactions.push({
          ...d.transactions[0],
          id: 'd1',
          type: 'debt_repayment',
          liabilityId: 'nope',
        }),
    ],
    [
      'chuyển khoản thiếu tài khoản nguồn',
      (d) =>
        d.transactions.push({
          id: 'x1',
          type: 'transfer',
          toAccountId: d.accounts[0].id,
          amountMinor: 1,
          date: '2026-12-01',
          createdAt: NOW,
        }),
    ],
    ['mục tiêu trạng thái lạ', (d) => (d.goals[0].status = 'zzz')],
    ['mục tiêu đích 0', (d) => (d.goals[0].targetMinor = 0)],
    ['đóng góp mục tiêu số tiền âm', (d) => (d.goalContributions[0].amountMinor = -1)],
    [
      'ngân sách tháng sai',
      (d) =>
        d.budgets.push({ id: 'b1', month: '2026-13', amountMinor: 1, scope: { kind: 'total' } }),
    ],
    [
      'tỷ giá không dương',
      (d) =>
        d.fxRates.push({ from: 'USD', to: 'VND', rate: '0', asOf: '2026-12-01', source: 'manual' }),
    ],
    [
      'tỷ giá chữ',
      (d) =>
        d.fxRates.push({
          from: 'USD',
          to: 'VND',
          rate: 'abc',
          asOf: '2026-12-01',
          source: 'manual',
        }),
    ],
  ];
  it.each(bad)('từ chối: %s', (_name, mut) => {
    expect(tryMutated(mut)).toBe('corrupt');
  });

  it('chuyển khoản khác tiền tệ phải có số tiền nhận, cùng tiền tệ thì không được có', () => {
    const s = setup();
    const v = s.ledger.createAccount({
      name: 'V',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 50 * M,
    });
    const u = s.ledger.createAccount({ name: 'U', kind: 'bank', currency: 'USD', openingMinor: 0 });
    const w = s.ledger.createAccount({ name: 'W', kind: 'bank', currency: 'VND', openingMinor: 0 });
    s.ledger.createTxn({
      type: 'transfer',
      fromAccountId: v.id,
      toAccountId: u.id,
      amountMinor: 2 * M,
      toAmountMinor: 8000,
      date: '2026-12-01',
    });
    s.ledger.createTxn({
      type: 'transfer',
      fromAccountId: v.id,
      toAccountId: w.id,
      amountMinor: M,
      date: '2026-12-01',
    });
    const b = JSON.parse(JSON.stringify(exportUserData(s.repos, NOW)));
    const t0 = setup();
    expect(
      restoreUserData(t0.db, t0.repos, 'u1', b, NOW, false, rules).counts.transactions.add,
    ).toBe(2);
    const noTo = JSON.parse(JSON.stringify(b));
    delete must(noTo.transactions.find((x: Row) => x.toAmountMinor)).toAmountMinor;
    const t1 = setup();
    expect(codeOf(() => restoreUserData(t1.db, t1.repos, 'u1', noTo, NOW))).toBe('corrupt');
    const extra = JSON.parse(JSON.stringify(b));
    must(extra.transactions.find((x: Row) => x.toAccountId === w.id)).toAmountMinor = 5;
    const t2 = setup();
    expect(codeOf(() => restoreUserData(t2.db, t2.repos, 'u1', extra, NOW))).toBe('corrupt');
  });

  it('tệp quá lớn bị từ chối trước khi phân tích', () => {
    expect(codeOf(() => parseBackup('{"schema":1}', 5))).toBe('too_large');
    expect(parseBackup('{"schema":1}', 100).schema).toBe(1);
  });

  it('bản xuất thật có hoàn tiền, điều chỉnh, trả nợ kèm lãi, chuyển khoản vẫn khôi phục nguyên vẹn', () => {
    const s = setup();
    const a = s.ledger.createAccount({
      name: 'A',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 20 * M,
    });
    const b = s.ledger.createAccount({ name: 'B', kind: 'cash', currency: 'VND', openingMinor: 0 });
    const food = s.ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const fee = s.ledger.createCategory({ name: 'Phí', type: 'expense' });
    const e = s.ledger.createTxn({
      type: 'expense',
      accountId: a.id,
      categoryId: food.id,
      amountMinor: 2 * M,
      date: '2026-12-01',
    });
    s.ledger.createTxn({
      type: 'refund',
      accountId: a.id,
      refundOfId: e.id,
      amountMinor: M,
      date: '2026-12-02',
    } as never);
    s.ledger.adjustBalance(a.id, 12 * M, 'kiểm kê');
    s.ledger.createTxn({
      type: 'transfer',
      fromAccountId: a.id,
      toAccountId: b.id,
      amountMinor: M,
      date: '2026-12-03',
    });
    s.repos.insertLiability({
      id: 'l1',
      userId: 'u1',
      name: 'Vay',
      type: 'other',
      outstandingMinor: 5 * M,
      currency: 'VND',
      earlyFeePct: 1.5,
      payoffExtraMinor: 100_000,
      status: 'active',
      version: 1,
      createdAt: NOW,
      updatedAt: NOW,
      deletedAt: null,
    });
    s.ledger.repayDebt('l1', a.id, M, { amountMinor: 50_000, categoryId: fee.id });
    s.repos.saveRule(
      {
        id: 'rd1',
        userId: 'u1',
        name: 'Trả nợ Vay',
        kind: 'debt',
        liabilityId: 'l1',
        amountMinor: 500_000,
        categoryId: fee.id,
        accountId: a.id,
        frequency: 'month',
        interval: 1,
        startDate: '2026-12-10',
        mode: 'ask',
        status: 'active',
        processedThrough: null,
      },
      NOW,
    );
    const backup = JSON.parse(JSON.stringify(exportUserData(s.repos, NOW)));
    const t = setup();
    restoreUserData(t.db, t.repos, 'u1', parseBackup(JSON.stringify(backup)), NOW, false, rules);
    expect(strip(exportUserData(t.repos, NOW))).toEqual(strip(backup));
    expect(t.ledger.balances().get(a.id)).toBe(s.ledger.balances().get(a.id));
    expect(t.repos.listRules()[0]).toMatchObject({ kind: 'debt', liabilityId: 'l1' });
    expect(t.repos.getLiability('l1')).toMatchObject({
      earlyFeePct: 1.5,
      payoffExtraMinor: 100_000,
    });
    // Quy tắc trả nợ trỏ tới khoản nợ không có trong tệp → từ chối.
    const bad = JSON.parse(JSON.stringify(backup));
    bad.recurringRules[0].liabilityId = 'khong-co';
    const u = setup();
    expect(
      codeOf(() =>
        restoreUserData(u.db, u.repos, 'u1', parseBackup(JSON.stringify(bad)), NOW, false, rules),
      ),
    ).toBe('corrupt');
  });
});
