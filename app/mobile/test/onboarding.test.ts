import { describe, expect, it } from 'vitest';
import { defaultConfig } from '@pfm/config';
import {
  budgetAction,
  categoryChanges,
  categoryChips,
  firstTxnKey,
  parseRefs,
  txnAction,
  dailyEstimate,
  daysInMonth,
  isOptionalStep,
  nextStep,
  prevStep,
  progressPct,
  resolveOnboarding,
  segmentIndex,
} from '../src/logic/onboardingVm';

describe('onboardingVm', () => {
  it('người dùng mới bắt đầu từ bước 0; người dùng cũ đã có tài khoản coi như xong', () => {
    expect(resolveOnboarding(null, false)).toBe(0);
    expect(resolveOnboarding(null, true)).toBe('done');
    expect(resolveOnboarding('done', false)).toBe('done');
  });
  it('khôi phục bước đang làm dở; chưa có tài khoản thì không vượt qua bước tạo tài khoản', () => {
    expect(resolveOnboarding('3', true)).toBe(3);
    expect(resolveOnboarding('3', false)).toBe(1);
    expect(resolveOnboarding('1', false)).toBe(1);
  });
  it('giá trị lưu hỏng được xử lý an toàn', () => {
    expect(resolveOnboarding('abc', false)).toBe(0);
    expect(resolveOnboarding('99', true)).toBe('done');
    expect(resolveOnboarding('-1', false)).toBe(0);
  });
  it('bước tiếp/trước không vượt biên; chỉ ngân sách và giao dịch đầu là tùy chọn; tiến độ 0–100', () => {
    expect(prevStep(0)).toBe(0);
    expect(nextStep(5)).toBe(5);
    expect([0, 1, 2, 3, 4, 5].map(isOptionalStep)).toEqual([false, false, false, true, true, false]);
    expect(progressPct(0)).toBe(0);
    expect(progressPct(5)).toBe(100);
  });

  it('số ngày trong tháng và ước tính chi mỗi ngày làm tròn xuống theo cấu hình (ONB-04: 10 triệu → 322.000)', () => {
    expect(daysInMonth('2026-12')).toBe(31);
    expect(daysInMonth('2028-02')).toBe(29);
    expect(dailyEstimate(10_000_000, '2026-12', 1000)).toBe(322_000);
    expect(dailyEstimate(500, '2026-12', 1000)).toBe(16); // làm tròn ra 0 thì giữ phần nguyên
    expect(dailyEstimate(0, '2026-12', 1000)).toBe(0);
    expect(dailyEstimate(-5, '2026-12', 1000)).toBe(0);
  });
  it('thanh tiến độ 4 đoạn chỉ cho ONB-02..05', () => {
    expect([0, 1, 2, 3, 4, 5].map(segmentIndex)).toEqual([null, 1, 2, 3, 4, null]);
  });
  it('ONB-03: 12 chip, 7 chọn sẵn, "Khác" luôn có và không hiện thành chip', () => {
    const d = defaultConfig.defaultCategories;
    const label = (c: string) => ({ other_expense: 'Khác', other_income: 'Khác' })[c] ?? c;
    const mk = (code: string, type: 'expense' | 'income') => ({ id: `${type}:${code}`, name: label(code), type, archived: false, isDefault: true });
    const cats = [...d.expense.map((c) => mk(c, 'expense')), ...d.income.map((c) => mk(c, 'income'))];
    const { chips, initialSkipIds } = categoryChips(cats, d, label);
    expect(chips).toHaveLength(12);
    expect(chips.some((c) => c.name === 'Khác')).toBe(false);
    expect(chips.length - initialSkipIds.length).toBe(7);
    expect(initialSkipIds).toEqual(['expense:entertainment', 'expense:education', 'expense:travel', 'expense:gift', 'income:bonus']);
  });
  it('danh mục đã lưu trữ vẫn hiện thành chip để chọn lại (D-61)', () => {
    const d = defaultConfig.defaultCategories;
    const cats = [{ id: 'a', name: 'food', type: 'expense' as const, archived: true, isDefault: true }];
    expect(categoryChips(cats, d, (c) => c).chips).toHaveLength(1);
  });

  it('ONB-03: quay lại bước danh mục — danh mục đã lưu trữ vẫn hiện và giữ trạng thái không chọn', () => {
    const d = defaultConfig.defaultCategories;
    const label = (c: string) => c;
    const mk = (code: string, type: 'expense' | 'income', archived: boolean) => ({ id: `${type}:${code}`, name: label(code), type, archived, isDefault: true });
    const cats = [...d.expense.map((c) => mk(c, 'expense', c === 'travel')), ...d.income.map((c) => mk(c, 'income', false))];
    const first = categoryChips(cats, d, label, false);
    const again = categoryChips(cats, d, label, true);
    expect(again.chips.some((c) => c.id === 'expense:travel')).toBe(true);
    expect(again.initialSkipIds).toEqual(['expense:travel']);
    expect(first.initialSkipIds).toContain('expense:education');
  });
  it('categoryChanges chỉ ghi phần thay đổi: bỏ chọn → lưu trữ, chọn lại → khôi phục', () => {
    const chips = [
      { id: 'a', archived: false },
      { id: 'b', archived: true },
      { id: 'c', archived: false },
    ];
    expect(categoryChanges(chips, ['a', 'b'])).toEqual({ archive: ['a'], restore: [] });
    expect(categoryChanges(chips, ['a'])).toEqual({ archive: ['a'], restore: ['b'] });
  });
  it('parseRefs xử lý giá trị hỏng an toàn', () => {
    expect(parseRefs(null)).toEqual({});
    expect(parseRefs('xxx')).toEqual({});
    expect(parseRefs('{"categoriesApplied":true,"txnRev":2}')).toEqual({ categoriesApplied: true, txnRev: 2 });
    expect(parseRefs('{"txnRev":-1,"categoriesApplied":"x"}')).toEqual({});
  });
  it('khóa chống trùng ổn định theo người dùng và số lần thay', () => {
    expect(firstTxnKey('u1', 0)).toBe(firstTxnKey('u1', 0));
    expect(firstTxnKey('u1', 0)).not.toBe(firstTxnKey('u1', 1));
  });
  it('budgetAction: tạo / cập nhật / không đổi', () => {
    expect(budgetAction(undefined, 100)).toBe('create');
    expect(budgetAction(100, 200)).toBe('update');
    expect(budgetAction(100, 100)).toBe('none');
  });
  it('txnAction: tạo / sửa / thay khi đổi loại / không đổi', () => {
    const ex = { type: 'expense', amountMinor: 10, categoryId: 'c', accountId: 'a' };
    expect(txnAction(undefined, { ...ex })).toBe('create');
    expect(txnAction(ex, { ...ex })).toBe('none');
    expect(txnAction(ex, { ...ex, amountMinor: 20 })).toBe('edit');
    expect(txnAction(ex, { ...ex, type: 'income' })).toBe('replace');
  });
});
