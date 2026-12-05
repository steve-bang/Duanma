import { describe, expect, it } from 'vitest';
import { DomainError } from '@pfm/domain';
import { exportUserData, parseBackup, restoreUserData } from '../src';
import { cfg, setup } from './helpers';

const NOW = '2026-12-04T05:00:00.000Z';
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).message;
  }
  return undefined;
};
const icon = cfg.categoryStyle.icons[0]!;
const color = cfg.categoryStyle.colors[1]!;

describe('biểu tượng và màu danh mục (CAT-02, D-75)', () => {
  it('tạo với biểu tượng/màu hợp lệ thì lưu và đọc lại được; không truyền thì để trống', () => {
    const s = setup();
    const a = s.ledger.createCategory({ name: 'Cà phê', type: 'expense', icon, color });
    const b = s.ledger.createCategory({ name: 'Trà', type: 'expense' });
    const all = s.repos.listCategories();
    expect(all.find((c) => c.id === a.id)).toMatchObject({ icon, color });
    expect(all.find((c) => c.id === b.id)?.icon).toBeUndefined();
  });
  it('giá trị ngoài danh sách cấu hình bị từ chối, không tạo danh mục', () => {
    const s = setup();
    expect(
      code(() => s.ledger.createCategory({ name: 'X', type: 'expense', icon: 'khong-co' })),
    ).toContain('category_icon');
    expect(
      code(() => s.ledger.createCategory({ name: 'X', type: 'expense', color: '#123456' })),
    ).toContain('category_color');
    expect(s.repos.listCategories()).toHaveLength(0);
  });
  it('sửa kiểu danh mục riêng; danh mục mặc định không đổi kiểu', () => {
    const s = setup();
    s.ledger.seedDefaultCategories([{ name: 'Lương', type: 'income' }]);
    const c = s.ledger.createCategory({ name: 'Cà phê', type: 'expense' });
    s.ledger.editCategory(c.id, { icon, color });
    expect(s.repos.listCategories().find((x) => x.id === c.id)).toMatchObject({ icon, color });
    const d = s.repos.listCategories().find((x) => x.isDefault)!;
    expect(code(() => s.ledger.editCategory(d.id, { icon }))).toBe('permission_denied');
  });
  it('nạp danh mục mặc định kèm kiểu; backfill chỉ gán cho danh mục chưa có kiểu, chạy lặp không đổi', () => {
    const s = setup();
    s.ledger.seedDefaultCategories([
      { name: 'Lương', type: 'income' },
      { name: 'Ăn uống', type: 'expense', icon: 'coffee', color },
    ]);
    const items = [
      {
        name: 'Lương',
        type: 'income' as const,
        icon: 'briefcase',
        color: cfg.categoryStyle.colors[0]!,
      },
      {
        name: 'Ăn uống',
        type: 'expense' as const,
        icon: 'utensils',
        color: cfg.categoryStyle.colors[0]!,
      },
    ];
    s.ledger.backfillDefaultCategoryStyles(items);
    s.ledger.backfillDefaultCategoryStyles(items);
    const by = (n: string) => s.repos.listCategories().find((c) => c.name === n)!;
    expect(by('Lương')).toMatchObject({ icon: 'briefcase' }); // chưa có kiểu → gán
    expect(by('Ăn uống')).toMatchObject({ icon: 'coffee', color }); // đã có kiểu → giữ nguyên
  });
  it('sao lưu và khôi phục giữ biểu tượng/màu; giá trị lạ trong tệp bị bỏ, tệp vẫn dùng được', () => {
    const src = setup('u1');
    src.ledger.createCategory({ name: 'Cà phê', type: 'expense', icon, color });
    src.ledger.createCategory({ name: 'Trà', type: 'expense', icon, color });
    const data = exportUserData(src.repos, NOW) as unknown as {
      categories: Array<Record<string, unknown>>;
    };
    data.categories.find((c) => c.name === 'Trà')!.icon = 'khong-co';
    const dst = setup('u1');
    restoreUserData(dst.db, dst.repos, 'u1', parseBackup(JSON.stringify(data)), NOW, false, {
      categoryIcons: cfg.categoryStyle.icons,
      categoryColors: cfg.categoryStyle.colors,
    });
    const by = (n: string) => dst.repos.listCategories().find((c) => c.name === n)!;
    expect(by('Cà phê')).toMatchObject({ icon, color });
    expect(by('Trà').icon).toBeUndefined();
    expect(by('Trà').color).toBe(color);
  });
});
