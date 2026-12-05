import { describe, expect, it } from 'vitest';
import type { Account, Category, Txn } from '@pfm/domain';
import { cfg } from '../../data/test/helpers';
import { EMPTY_FILTER, filterTxns, groupByDay, isFiltering, sheetFilterCount } from '../src/logic/activityVm';

const base = { userId: 'u', version: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: 'x', deletedAt: null };
const accounts = [
  { id: 'a1', name: 'Tiền mặt', currency: 'VND' },
  { id: 'a2', name: 'Techcombank', currency: 'VND' },
  { id: 'a3', name: 'USD', currency: 'USD' },
] as Account[];
const cats = [
  { id: 'c1', name: 'Ăn uống', icon: 'utensils' },
  { id: 'c2', name: 'Lương' },
] as Category[];
const txns = [
  { ...base, id: '1', type: 'expense', accountId: 'a1', categoryId: 'c1', amountMinor: 45_000, date: '2026-12-05', description: 'Cà phê' },
  { ...base, id: '2', type: 'income', accountId: 'a2', categoryId: 'c2', amountMinor: 25_000_000, date: '2026-12-01' },
  { ...base, id: '3', type: 'expense', accountId: 'a2', categoryId: 'c1', amountMinor: 650_000, date: '2026-12-01' },
  { ...base, id: '4', type: 'transfer', fromAccountId: 'a2', toAccountId: 'a1', amountMinor: 2_000_000, date: '2026-11-30' },
  { ...base, id: '5', type: 'expense', accountId: 'a3', categoryId: 'c1', amountMinor: 500, date: '2026-11-29' },
  { ...base, id: '6', type: 'expense', accountId: 'a1', categoryId: 'c1', amountMinor: 1, date: '2025-12-31' },
] as unknown as Txn[];

describe('lọc theo danh mục và khoảng ngày', () => {
  it('danh mục, từ/đến gồm cả hai đầu, đếm điều kiện sheet', () => {
    const ids = (p: Partial<typeof EMPTY_FILTER>) => filterTxns(txns, accounts, cats, { ...EMPTY_FILTER, ...p }).map((x) => x.id);
    expect(ids({ categoryId: 'c2' })).toEqual(['2']);
    expect(ids({ from: '2026-12-01', to: '2026-12-01' }).sort()).toEqual(['2', '3']);
    expect(ids({ to: '2026-11-30' })).toEqual(['4', '5', '6']);
    expect(ids({ from: '2026-12-02' })).toEqual(['1']);
    expect(sheetFilterCount({ ...EMPTY_FILTER, type: 'income', from: '2026-12-01' })).toBe(2);
    expect(sheetFilterCount({ ...EMPTY_FILTER, query: 'x' })).toBe(0);
    expect(isFiltering({ ...EMPTY_FILTER, categoryId: 'c1' })).toBe(true);
  });
});

describe('nhóm theo ngày (ACT-01)', () => {
  const groups = groupByDay(filterTxns(txns, accounts, cats, EMPTY_FILTER), accounts, cats, '2026-12-05', cfg);
  it('nhãn ngày: Hôm nay, thứ trong tuần, khác năm ghi đủ năm', () => {
    expect(groups.map((g) => g.label)).toEqual([
      'Hôm nay · 05/12',
      'Thứ Ba · 01/12',
      'Thứ Hai · 30/11',
      'Chủ nhật · 29/11',
      'Thứ Tư · 31/12/2025',
    ]);
  });
  it('tổng thu−chi của ngày chỉ tính khoản bằng tiền tệ gốc; chuyển khoản và ngoại tệ không tính', () => {
    expect(groups[0]).toMatchObject({ totalKind: 'expense' });
    expect(groups[0]!.totalText).toContain('45.000');
    expect(groups[0]!.totalText!.startsWith('−')).toBe(true);
    expect(groups[1]).toMatchObject({ totalKind: 'income' });
    expect(groups[1]!.totalText!.startsWith('+')).toBe(true);
    expect(groups[1]!.totalText).toContain('24.350.000');
    expect(groups[2]!.totalText).toBeNull();
    expect(groups[3]!.totalText).toBeNull();
  });
  it('dòng: tiêu đề là ghi chú (kèm danh mục ở dòng phụ) hoặc tên danh mục; chuyển khoản có biểu tượng loại', () => {
    expect(groups[0]!.rows[0]).toMatchObject({ title: 'Cà phê', subtitle: 'Ăn uống · Tiền mặt', kind: 'expense', tile: { kind: 'category', look: { icon: 'utensils' } } });
    const r1 = groups[1]!.rows.find((r) => r.id === '3')!;
    expect(r1).toMatchObject({ title: 'Ăn uống', subtitle: 'Techcombank' });
    expect(groups[2]!.rows[0]).toMatchObject({ title: 'Chuyển khoản', tile: { kind: 'icon', icon: 'transfer' } });
    expect(groups[2]!.rows[0]!.subtitle).toBe('Techcombank → Tiền mặt');
  });
});
