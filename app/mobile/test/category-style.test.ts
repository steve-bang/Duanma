import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import { categoryLook, categoryOption } from '../src/logic/categoryStyle';

describe('kiểu hiển thị danh mục', () => {
  it('dùng kiểu đã lưu khi nằm trong danh sách cấu hình', () => {
    const icon = cfg.categoryStyle.icons[2]!;
    const color = cfg.categoryStyle.colors[3]!;
    expect(categoryLook({ id: 'a', icon, color }, cfg)).toEqual({ icon, color });
  });
  it('chưa có kiểu hoặc không còn trong cấu hình → biểu tượng dự phòng và màu ổn định theo id', () => {
    const a1 = categoryLook({ id: 'abc' }, cfg);
    const a2 = categoryLook({ id: 'abc', icon: 'khong-co', color: '#000000' }, cfg);
    expect(a1.icon).toBe(cfg.categoryStyle.fallbackIcon);
    expect(a2).toEqual(a1);
    expect(cfg.categoryStyle.colors).toContain(a1.color);
  });
  it('các danh mục khác nhau có thể ra màu khác nhau, cùng id luôn cùng màu', () => {
    const colors = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => categoryLook({ id }, cfg).color));
    expect(colors.size).toBeGreaterThan(1);
    expect(categoryLook({ id: 'z' }, cfg)).toEqual(categoryLook({ id: 'z' }, cfg));
  });
  it('mọi mã danh mục mặc định đều có kiểu hợp lệ trong cấu hình', () => {
    const codes = [...cfg.defaultCategories.expense, ...cfg.defaultCategories.income, cfg.txn.transferFeeCategoryCode];
    for (const c of codes) {
      const d = cfg.categoryStyle.defaults[c];
      expect(d, c).toBeDefined();
      expect(cfg.categoryStyle.icons).toContain(d!.icon);
      expect(cfg.categoryStyle.colors).toContain(d!.color);
    }
  });
});

describe('lựa chọn danh mục có biểu tượng', () => {
  it('giá trị là id, nhãn mặc định là tên, kiểu lấy từ categoryLook', () => {
    const c = { id: 'c1', name: 'Ăn uống', icon: cfg.categoryStyle.icons[0], color: cfg.categoryStyle.colors[0] };
    const o = categoryOption(c, cfg);
    expect(o).toEqual({ value: 'c1', label: 'Ăn uống', look: categoryLook(c, cfg) });
    expect(categoryOption(c, cfg, 'Ăn uống (đã lưu trữ)').label).toBe('Ăn uống (đã lưu trữ)');
  });
});
