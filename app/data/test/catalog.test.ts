import { describe, expect, it } from 'vitest';
import { DomainError } from '@pfm/domain';
import { setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};

describe('danh mục', () => {
  it('không trùng tên cùng loại (không phân biệt hoa thường); khác loại được; sửa tên; lưu trữ và khôi phục', () => {
    const { ledger, repos } = setup();
    const food = ledger.createCategory({ name: 'Ăn uống', type: 'expense' });
    expect(code(() => ledger.createCategory({ name: ' ăn UỐNG ', type: 'expense' }))).toBe(
      'duplicate_name',
    );
    ledger.createCategory({ name: 'Ăn uống', type: 'income' });
    ledger.editCategory(food.id, { name: 'Ăn ngoài' });
    expect(repos.listCategories().find((c) => c.id === food.id)!.name).toBe('Ăn ngoài');
    ledger.editCategory(food.id, { archived: true });
    expect(repos.listCategories().find((c) => c.id === food.id)!.archived).toBe(true);
    ledger.createCategory({ name: 'Ăn ngoài', type: 'expense' }); // tên của danh mục đã lưu trữ được dùng lại
    expect(code(() => ledger.editCategory(food.id, { archived: false }))).toBe('duplicate_name');
    expect(code(() => ledger.editCategory(food.id, { name: ' ' }))).toBe('invalid_input');
    expect(code(() => ledger.editCategory('khong-co', { name: 'x' }))).toBe('invalid_input');
  });
  it('danh mục mặc định không sửa trực tiếp (CAT-BR-006)', () => {
    const { db, ledger } = setup();
    db.run(
      "INSERT INTO categories (id,user_id,name,type,is_default,archived,version,created_at,updated_at) VALUES ('d1',NULL,'Mặc định','expense',1,0,1,'x','x')",
    );
    expect(code(() => ledger.editCategory('d1', { name: 'Đổi' }))).toBe('permission_denied');
  });
  it('danh mục đã lưu trữ vẫn hiện tên trên giao dịch cũ', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({
      name: 'Ví',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 1000,
    });
    const c = ledger.createCategory({ name: 'Cũ', type: 'expense' });
    ledger.createTxn({
      type: 'expense',
      accountId: a.id,
      categoryId: c.id,
      amountMinor: 10,
      date: '2026-12-01',
    });
    ledger.editCategory(c.id, { archived: true });
    expect(repos.listCategories().some((x) => x.id === c.id)).toBe(true);
    expect(
      code(() =>
        ledger.createTxn({
          type: 'expense',
          accountId: a.id,
          categoryId: c.id,
          amountMinor: 10,
          date: '2026-12-01',
        }),
      ),
    ).toBe('category_archived');
  });
});

describe('tài khoản', () => {
  it('sửa tên, không tắt cho phép âm khi đang âm, điều chỉnh số dư có lý do', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({
      name: 'Thẻ',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 100,
      allowNegative: true,
    });
    const c = ledger.createCategory({ name: 'Chi', type: 'expense' });
    ledger.createTxn({
      type: 'expense',
      accountId: a.id,
      categoryId: c.id,
      amountMinor: 500,
      date: '2026-12-01',
    });
    expect(ledger.balances().get(a.id)).toBe(-400);
    expect(code(() => ledger.editAccount(a.id, { allowNegative: false }))).toBe(
      'insufficient_balance',
    );
    expect(ledger.editAccount(a.id, { name: ' Thẻ VCB ' }).name).toBe('Thẻ VCB');
    expect(code(() => ledger.editAccount(a.id, { name: ' ' }))).toBe('invalid_input');
    expect(code(() => ledger.editAccount('x', { name: 'y' }))).toBe('account_missing');
    ledger.adjustBalance(a.id, 0, 'Đối chiếu sao kê');
    expect(ledger.balances().get(a.id)).toBe(0);
    expect(ledger.editAccount(a.id, { allowNegative: false }).allowNegative).toBe(false);
    expect(repos.listAccounts()[0]!.name).toBe('Thẻ VCB');
  });
});
