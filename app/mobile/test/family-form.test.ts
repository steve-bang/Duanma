import { describe, expect, it } from 'vitest';
import { cfg } from '../../data/test/helpers';
import { pctOf, validateContribution, validateFamilyAmount, validateGoalForm } from '../src/logic/familyForm';

describe('familyForm', () => {
  it('số tiền chung: > 0, đúng định dạng, không vượt trần', () => {
    expect(validateFamilyAmount('15000000', cfg)).toEqual({ ok: true, amountMinor: 15_000_000 });
    expect(validateFamilyAmount('0', cfg)).toEqual({ ok: false, error: 'error.amount_zero' });
    expect(validateFamilyAmount('abc', cfg)).toEqual({ ok: false, error: 'error.amount_format' });
  });
  it('mục tiêu chung: tên và số tiền bắt buộc', () => {
    expect(validateGoalForm({ name: ' ', targetText: '' }, cfg)).toMatchObject({ ok: false, errors: { name: 'error.name_required', target: 'error.amount_format' } });
    expect(validateGoalForm({ name: ' Mua nhà ', targetText: '500000000' }, cfg)).toEqual({ ok: true, name: 'Mua nhà', targetMinor: 500_000_000 });
  });
  it('đóng góp: ngày trống = hôm nay; ngày sai báo lỗi', () => {
    expect(validateContribution({ amountText: '70000000', dateText: '' }, '2026-12-05', cfg)).toEqual({ ok: true, amountMinor: 70_000_000, date: '2026-12-05' });
    expect(validateContribution({ amountText: '1', dateText: '99/9/2026' }, '2026-12-05', cfg)).toMatchObject({ ok: false, errors: { date: 'error.date_invalid' } });
  });
  it('pctOf', () => {
    expect(pctOf(9_200_000, 15_000_000)).toBe(61);
    expect(pctOf(5, null)).toBe(0);
  });
});

import { validateBudgetEdit, validateSharedTxn } from '../src/logic/familyForm';
describe('familyForm: giao dịch chung và ngân sách danh mục', () => {
  it('giao dịch chung: số tiền, danh mục bắt buộc; ngày trống = hôm nay', () => {
    expect(validateSharedTxn({ type: 'expense', amountText: '85000', categoryId: 'c1', dateText: '', note: ' Cà phê ' }, 0, '2026-12-05', cfg)).toEqual({
      ok: true,
      input: { type: 'expense', categoryId: 'c1', amountMinor: 85000, date: '2026-12-05', description: 'Cà phê' },
    });
    expect(validateSharedTxn({ type: 'income', amountText: '0', dateText: 'x', note: '' }, 0, '2026-12-05', cfg)).toMatchObject({
      ok: false,
      errors: { amount: 'error.amount_zero', category: 'error.category_missing', date: 'error.date_invalid' },
    });
  });
  it('ngân sách danh mục: bỏ ô trống, báo lỗi từng ô và tổng vượt', () => {
    expect(validateBudgetEdit({ totalText: '1000000', cats: { A: '600000', B: '', C: '300000' } }, cfg)).toEqual({
      ok: true,
      totalMinor: 1_000_000,
      categories: [{ name: 'A', amountMinor: 600000 }, { name: 'C', amountMinor: 300000 }],
    });
    expect(validateBudgetEdit({ totalText: '1000000', cats: { A: '700000', C: '400000' } }, cfg)).toMatchObject({ ok: false, sum: 'family.budget.sum_error' });
    expect(validateBudgetEdit({ totalText: '', cats: { A: 'x' } }, cfg)).toMatchObject({ ok: false, total: 'error.amount_format', cats: { A: 'error.amount_format' } });
  });
});

import { limitLevel } from '../src/logic/familyForm';
it('limitLevel theo ngưỡng cấu hình', () => {
  expect(limitLevel(50, 100, cfg.budgetWarnThresholds)).toBe('ok');
  expect(limitLevel(80, 100, cfg.budgetWarnThresholds)).toBe('near');
  expect(limitLevel(100, 100, cfg.budgetWarnThresholds)).toBe('over');
  expect(limitLevel(5, 0, cfg.budgetWarnThresholds)).toBe('ok');
});
