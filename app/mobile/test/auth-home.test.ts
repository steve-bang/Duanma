import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import { DomainError, type Account, type Category, type Txn } from '@pfm/domain';
import { canSubmitRegister, registerFormError } from '../src/logic/authForm';
import { authErrorKey } from '../src/logic/authErrors';
import { homeBudget, recentRows, relativeDateLabel } from '../src/logic/homeVm';
import type { BudgetRow } from '../src/logic/planVm';

const au = { version: 1, createdAt: '2026-12-01T00:00:00Z', updatedAt: 'x' };
const acc = (id: string, name: string): Account => ({ id, userId: 'u', name, kind: 'cash', currency: 'VND', openingMinor: 0, allowNegative: false, archived: false, ...au });
const cat = (id: string, name: string): Category => ({ id, userId: 'u', name, type: 'expense', isDefault: false, archived: false, ...au });
const exp = (id: string, date: string, amountMinor: number, over: Partial<Txn> = {}): Txn =>
  ({ id, userId: 'u', type: 'expense', date, accountId: 'a1', categoryId: 'c1', amountMinor, ...au, ...over }) as Txn;
const accounts = [acc('a1', 'Tiền mặt')];
const categories = [cat('c1', 'Ăn uống')];
const today = '2026-12-04';

describe('biểu mẫu đăng ký', () => {
  const ok = { email: 'a@x.vn', password: 'matkhau123', displayName: '', termsAccepted: true };
  it('cần email, mật khẩu và đồng ý Điều khoản; tên hiển thị tùy chọn', () => {
    expect(registerFormError(ok)).toBeNull();
    expect(registerFormError({ ...ok, termsAccepted: false })).toBe('auth.error.terms');
    expect(registerFormError({ ...ok, email: '  ' })).toBe('auth.error.invalid');
    expect(canSubmitRegister({ ...ok, password: '' })).toBe(false);
    expect(canSubmitRegister(ok)).toBe(true);
  });
  it('lỗi tên quá dài có thông báo riêng', () => {
    expect(authErrorKey(new DomainError('invalid_input', 'name_too_long'))).toBe('auth.error.name');
  });
});

describe('giao dịch gần đây', () => {
  it('mới → cũ, bỏ khoản phụ và giao dịch đã xóa, giới hạn theo số lượng', () => {
    const rows = recentRows(
      [
        exp('t1', '2026-12-02', 10_000),
        exp('t2', '2026-12-04', 20_000, { description: 'Cà phê' }),
        exp('t3', '2026-12-04', 30_000, { feeOfId: 't2' }),
        exp('t4', '2026-12-03', 40_000, { deletedAt: '2026-12-04T00:00:00Z' }),
        exp('t5', '2026-12-03', 50_000),
      ],
      accounts,
      categories,
      today,
      2,
      cfg,
    );
    expect(rows.map((r) => r.id)).toEqual(['t2', 't5']);
    expect(rows[0]).toMatchObject({ title: 'Cà phê', initial: 'C', amountText: '−20.000 ₫', kind: 'expense' });
    expect(rows[0]?.meta).toBe('Hôm nay · Tiền mặt');
    expect(rows[1]).toMatchObject({ title: 'Ăn uống', initial: 'Ă' });
    expect(rows[1]?.meta).toBe('Hôm qua · Tiền mặt');
  });
  it('không có giao dịch hoặc số lượng 0 → danh sách rỗng', () => {
    expect(recentRows([], accounts, categories, today, 5, cfg)).toEqual([]);
    expect(recentRows([exp('t1', today, 1)], accounts, categories, today, 0, cfg)).toEqual([]);
  });
  it('nhãn ngày: hôm nay, hôm qua, còn lại theo định dạng ngày', () => {
    expect(relativeDateLabel(today, today)).toBe('Hôm nay');
    expect(relativeDateLabel('2026-12-03', today)).toBe('Hôm qua');
    expect(relativeDateLabel('2026-11-20', today)).toBe('20/11/2026');
  });
});

describe('ngân sách tổng trên Tổng quan', () => {
  const row = (scopeNames: string[] | null, amountMinor: number, actualMinor: number): BudgetRow => ({
    budget: { id: 'b', month: '2026-12', amountMinor, scope: scopeNames ? ['c1'] : 'total' },
    scopeNames,
    progress: { actualMinor, remainingMinor: amountMinor - actualMinor, usageRatio: actualMinor / amountMinor, overMinor: Math.max(0, actualMinor - amountMinor), crossed: [], fxNotes: [] },
    level: actualMinor > amountMinor ? 'over' : 'ok',
  });
  it('chỉ lấy ngân sách tổng; không có thì null', () => {
    expect(homeBudget([row(['Ăn uống'], 1_000_000, 500_000)])).toBeNull();
    expect(homeBudget([])).toBeNull();
  });
  it('tính phần trăm đã dùng, còn lại âm khi vượt', () => {
    expect(homeBudget([row(null, 4_000_000, 1_000_000)])).toMatchObject({ pct: 25, remainingMinor: 3_000_000, level: 'ok' });
    expect(homeBudget([row(null, 1_000_000, 1_250_000)])).toMatchObject({ pct: 125, remainingMinor: -250_000, level: 'over' });
  });
});
