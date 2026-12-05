import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import type { Account, Txn } from '@pfm/domain';
import { accountList, accountTxns } from '../src/logic/accountsVm';

const au = { version: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: 'x' };
const acc = (id: string, name: string, openingMinor: number, over: Partial<Account> = {}): Account =>
  ({ id, userId: 'u', name, kind: 'bank', currency: 'VND', openingMinor, allowNegative: false, archived: false, ...au, ...over }) as Account;
const exp = (id: string, accountId: string, amountMinor: number): Txn =>
  ({ id, userId: 'u', type: 'expense', date: '2026-12-02', accountId, categoryId: 'c', amountMinor, ...au }) as Txn;
const transfer = (id: string, from: string, to: string, amountMinor: number): Txn =>
  ({ id, userId: 'u', type: 'transfer', date: '2026-12-03', fromAccountId: from, toAccountId: to, amountMinor, ...au }) as Txn;

describe('danh sách tài khoản (ACC-01)', () => {
  const accounts = [acc('a', 'Techcombank', 10_000_000), acc('b', 'Tiền mặt', 1_000_000, { kind: 'cash' }), acc('z', 'Cũ', 500_000, { archived: true })];
  const txns = [exp('t1', 'a', 2_000_000), transfer('t2', 'a', 'b', 3_000_000)];
  it('số dư từng tài khoản = số dư ban đầu + giao dịch; tổng chỉ gồm tài khoản đang hoạt động', () => {
    const vm = accountList(accounts, txns, [], '2026-12-04', cfg);
    expect(vm.active.map((r) => [r.account.id, r.balanceMinor])).toEqual([['a', 5_000_000], ['b', 4_000_000]]);
    expect(vm.totalMinor).toBe(9_000_000);
  });
  it('tài khoản đã lưu trữ nằm riêng, vẫn có số dư riêng và không vào tổng', () => {
    const vm = accountList(accounts, txns, [], '2026-12-04', cfg);
    expect(vm.archived.map((r) => [r.account.id, r.balanceMinor])).toEqual([['z', 500_000]]);
  });
  it('chưa có tài khoản → tổng 0, hai danh sách rỗng', () => {
    expect(accountList([], [], [], '2026-12-04', cfg)).toMatchObject({ totalMinor: 0, active: [], archived: [] });
  });
});

describe('giao dịch của một tài khoản', () => {
  const txns = [exp('t1', 'a', 1), exp('t2', 'b', 1), transfer('t3', 'a', 'b', 1), transfer('t4', 'c', 'b', 1)];
  it('gồm giao dịch thường của tài khoản và chuyển khoản ở cả hai phía', () => {
    expect(accountTxns('a', txns).map((x) => x.id)).toEqual(['t1', 't3']);
    expect(accountTxns('b', txns).map((x) => x.id)).toEqual(['t2', 't3', 't4']);
    expect(accountTxns('khong-co', txns)).toEqual([]);
  });
});
