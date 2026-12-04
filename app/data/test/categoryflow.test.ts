import { describe, expect, it } from 'vitest';
import { DomainError } from '@pfm/domain';
import { exportUserData, parseBackup, restoreUserData } from '../src';
import { cfg, setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};
const NOW = '2026-12-04T05:00:00.000Z';

describe('danh mục', () => {
  const seed = () => {
    const s = setup();
    const acc = s.ledger.createAccount({
      name: 'A',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 1_000_000,
    });
    const cat = s.ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const t = s.ledger.createTxn({
      type: 'expense',
      accountId: acc.id,
      categoryId: cat.id,
      amountMinor: 100_000,
      date: '2026-12-01',
    });
    return { ...s, acc, cat, t };
  };
  it('lưu trữ danh mục/tài khoản không chặn sửa giao dịch cũ, nhưng chặn chọn cho giao dịch mới', () => {
    const s = seed();
    s.ledger.editCategory(s.cat.id, { archived: true });
    s.ledger.setAccountArchived(s.acc.id, true);
    const e = s.ledger.editTxn(s.t.id, { amountMinor: 150_000, description: 'sửa' }, s.t.version);
    expect(e).toMatchObject({ amountMinor: 150_000, description: 'sửa' });
    expect(
      code(() =>
        s.ledger.createTxn({
          type: 'expense',
          accountId: s.acc.id,
          categoryId: s.cat.id,
          amountMinor: 1,
          date: '2026-12-02',
        }),
      ),
    ).toBe('account_archived');
    s.ledger.setAccountArchived(s.acc.id, false);
    expect(
      code(() =>
        s.ledger.createTxn({
          type: 'expense',
          accountId: s.acc.id,
          categoryId: s.cat.id,
          amountMinor: 1,
          date: '2026-12-02',
        }),
      ),
    ).toBe('category_archived');
    // đổi sang danh mục đã lưu trữ khác vẫn bị chặn
    const other = s.ledger.createCategory({ name: 'Xe', type: 'expense' });
    s.ledger.editCategory(other.id, { archived: true });
    expect(code(() => s.ledger.editTxn(s.t.id, { categoryId: other.id }, e.version))).toBe(
      'category_archived',
    );
  });
  it('xóa rồi khôi phục giao dịch vẫn được khi danh mục đã lưu trữ ở giữa', () => {
    const s = seed();
    s.ledger.deleteTxn(s.t.id, s.t.version);
    s.ledger.editCategory(s.cat.id, { archived: true });
    expect(s.ledger.restoreTxn(s.t.id).deletedAt).toBeNull();
  });
  it('danh mục mặc định ẩn/hiện được nhưng không đổi tên', () => {
    const s = setup();
    s.ledger.seedDefaultCategories([{ name: 'Lương', type: 'income' }]);
    const d = s.repos.listCategories().find((c) => c.isDefault)!;
    expect(code(() => s.ledger.editCategory(d.id, { name: 'Khác' }))).toBe('permission_denied');
    s.ledger.editCategory(d.id, { archived: true });
    expect(s.repos.listCategories().find((c) => c.id === d.id)!.archived).toBe(true);
    s.ledger.editCategory(d.id, { archived: false });
    expect(s.repos.listCategories().find((c) => c.id === d.id)!.archived).toBe(false);
  });
  it('tên quá dài bị từ chối (giới hạn theo cấu hình); tên tài khoản cũng vậy', () => {
    const s = setup();
    const long = 'x'.repeat(cfg.nameMaxLength + 1);
    expect(code(() => s.ledger.createCategory({ name: long, type: 'expense' }))).toBe(
      'name_too_long',
    );
    expect(
      code(() =>
        s.ledger.createAccount({ name: long, kind: 'cash', currency: 'VND', openingMinor: 0 }),
      ),
    ).toBe('name_too_long');
    expect(
      code(() => s.ledger.createCategory({ name: 'x'.repeat(cfg.nameMaxLength), type: 'expense' })),
    ).toBeUndefined();
  });
  it('categoryImpact đếm định kỳ đang chạy và ngân sách dùng danh mục', () => {
    const s = seed();
    s.recurring.createRule({
      name: 'Cơm',
      kind: 'expense',
      amountMinor: 1,
      categoryId: s.cat.id,
      accountId: s.acc.id,
      frequency: 'monthly',
      interval: 1,
      startDate: '2026-12-01',
      mode: 'ask',
    } as never);
    expect(s.ledger.categoryImpact(s.cat.id)).toEqual({ activeRules: 1, budgets: 0 });
  });
  it('khôi phục sao lưu vào máy mới: danh mục mặc định chưa dùng không bị trùng tên', () => {
    const src = setup('u1');
    src.ledger.seedDefaultCategories([
      { name: 'Ăn uống', type: 'expense' },
      { name: 'Lương', type: 'income' },
    ]);
    const acc = src.ledger.createAccount({
      name: 'A',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 1_000_000,
    });
    const food = src.repos.listCategories().find((c) => c.name === 'Ăn uống')!;
    src.ledger.createTxn({
      type: 'expense',
      accountId: acc.id,
      categoryId: food.id,
      amountMinor: 1000,
      date: '2026-12-01',
    });
    const backup = parseBackup(JSON.stringify(exportUserData(src.repos, NOW)));
    // máy mới: tài khoản mới đã được nạp danh mục mặc định với id khác
    const dst = setup('u1');
    dst.ledger.seedDefaultCategories([
      { name: 'Ăn uống', type: 'expense' },
      { name: 'Lương', type: 'income' },
      { name: 'Khác', type: 'expense' },
    ]);
    restoreUserData(dst.db, dst.repos, 'u1', backup, NOW);
    const names = dst.repos
      .listCategories()
      .map((c) => `${c.type}|${c.name}`)
      .sort();
    expect(names).toEqual(['expense|Khác', 'expense|Ăn uống', 'income|Lương'].sort()); // không trùng, "Khác" chưa có trong bản sao lưu nên giữ
    const txn = dst.repos.listTxns()[0]!;
    expect(
      dst.repos.listCategories().some((c) => 'categoryId' in txn && c.id === txn.categoryId),
    ).toBe(true);
  });
});
