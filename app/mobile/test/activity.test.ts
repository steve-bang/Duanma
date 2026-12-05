import { describe, expect, it } from 'vitest';
import type { Account, Category, Txn } from '@pfm/domain';
import { EMPTY_FILTER, filterTxns, fold, isFiltering, monthOfFilter, withMonth } from '../src/logic/activityVm';

const base = { userId: 'u', version: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: 'x', deletedAt: null };
const acc = (id: string, name: string) => ({ id, name }) as Account;
const cat = (id: string, name: string) => ({ id, name }) as Category;
const accounts = [acc('a1', 'Ví tiền mặt'), acc('a2', 'Thẻ VCB')];
const cats = [cat('c1', 'Ăn uống'), cat('c2', 'Đi lại')];
const txns = [
  { ...base, id: '1', type: 'expense', accountId: 'a1', categoryId: 'c1', amountMinor: 5, date: '2026-12-01', description: 'Phở bò' },
  { ...base, id: '2', type: 'expense', accountId: 'a2', categoryId: 'c2', amountMinor: 5, date: '2026-12-03' },
  { ...base, id: '3', type: 'transfer', fromAccountId: 'a1', toAccountId: 'a2', amountMinor: 5, date: '2026-12-02' },
] as unknown as Txn[];

describe('lọc giao dịch', () => {
  it('bỏ dấu, không phân biệt hoa thường', () => {
    expect(fold('Đi LẠI')).toBe('di lai');
  });
  it('không lọc: mới nhất trước, không đổi đầu vào', () => {
    const r = filterTxns(txns, accounts, cats, EMPTY_FILTER);
    expect(r.map((x) => x.id)).toEqual(['2', '3', '1']);
    expect(txns[0]!.id).toBe('1');
    expect(isFiltering(EMPTY_FILTER)).toBe(false);
  });
  it('tìm theo ghi chú, danh mục (không dấu), tên tài khoản', () => {
    const q = (query: string) => filterTxns(txns, accounts, cats, { ...EMPTY_FILTER, query }).map((x) => x.id);
    expect(q('pho')).toEqual(['1']);
    expect(q('an uong')).toEqual(['1']);
    expect(q('vcb')).toEqual(['2', '3']);
    expect(q('không có')).toEqual([]);
  });
  it('lọc theo loại và tài khoản (chuyển khoản tính cả hai đầu)', () => {
    expect(filterTxns(txns, accounts, cats, { ...EMPTY_FILTER, type: 'transfer' }).map((x) => x.id)).toEqual(['3']);
    expect(filterTxns(txns, accounts, cats, { ...EMPTY_FILTER, accountId: 'a2' }).map((x) => x.id)).toEqual(['2', '3']);
    expect(isFiltering({ ...EMPTY_FILTER, accountId: 'a2' })).toBe(true);
  });
});

import { refundCandidates, validateTxnForm, type TxnFormState } from '../src/logic/txnForm';
import { defaultConfig } from '@pfm/config';

describe('hoàn tiền trong biểu mẫu', () => {
  const form = (p: Partial<TxnFormState>): TxnFormState => ({
    kind: 'refund',
    amountText: '5',
    accountId: 'a1',
    dateText: '01/12/2026',
    note: '',
    feeText: '',
    idempotencyKey: 'k',
    ...p,
  });
  const accs = [{ id: 'a1', currency: 'VND' }] as Account[];
  it('liên kết giao dịch gốc thì không cần danh mục; không liên kết thì bắt buộc', () => {
    const ok = validateTxnForm(form({ refundOfId: 'x' }), accs, defaultConfig);
    expect(ok.ok && ok.input).toMatchObject({ type: 'refund', refundOfId: 'x' });
    const bad = validateTxnForm(form({}), accs, defaultConfig);
    expect(!bad.ok && bad.errors.category).toBe('error.category_missing');
    const withCat = validateTxnForm(form({ categoryId: 'c1' }), accs, defaultConfig);
    expect(withCat.ok && withCat.input).toMatchObject({ categoryId: 'c1' });
  });
  it('ứng viên hoàn: chỉ chi còn hoàn được, trừ phần đã hoàn', () => {
    const t2 = [
      ...txns,
      { ...base, id: '9', type: 'refund', accountId: 'a1', refundOfId: '1', amountMinor: 5, date: '2026-12-04' },
    ] as unknown as Txn[];
    expect(refundCandidates(t2).map((x) => x.id)).toEqual(['2']);
  });
});

describe('chip tháng', () => {
  it('withMonth/monthOfFilter khứ hồi', () => {
    const f = withMonth(EMPTY_FILTER, '2026-12');
    expect(f.from).toBe('2026-12-01');
    expect(f.to).toBe('2026-12-31');
    expect(monthOfFilter(f)).toBe('2026-12');
    expect(monthOfFilter(withMonth(f, null))).toBeNull();
    expect(monthOfFilter({ from: '2026-12-02', to: '2026-12-31' })).toBeNull();
  });
});
