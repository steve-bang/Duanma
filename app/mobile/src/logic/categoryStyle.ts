/**
 * Mục đích: chọn biểu tượng và màu để vẽ một danh mục (logic thuần, dùng chung danh sách/biểu mẫu).
 * Quy tắc: CAT-02 — kiểu lưu theo danh mục; danh mục chưa có kiểu (dữ liệu cũ) dùng biểu tượng dự phòng và màu theo mã băm của tên,
 * nên cùng một danh mục luôn ra cùng một màu giữa các lần mở.
 * Phụ thuộc: @pfm/config, @pfm/domain.
 */
import type { AppConfig } from '@pfm/config';
import type { Category } from '@pfm/domain';

export interface CategoryLook {
  icon: string;
  color: string;
}

/** Băm chuỗi ổn định (không phụ thuộc nền tảng) ra số nguyên không âm. */
function stableHash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return h;
}

/** Kiểu hiển thị của danh mục; giá trị lưu nằm ngoài danh sách cấu hình (cấu hình đã đổi) cũng quay về mặc định. */
export function categoryLook(c: Pick<Category, 'id' | 'icon' | 'color'>, cfg: AppConfig): CategoryLook {
  const st = cfg.categoryStyle;
  const colors = st.colors.length > 0 ? st.colors : ['#5A6B82'];
  return {
    icon: c.icon && st.icons.includes(c.icon) ? c.icon : st.fallbackIcon,
    color: c.color && st.colors.includes(c.color) ? c.color : colors[stableHash(c.id) % colors.length]!,
  };
}

/** Một lựa chọn (chip) cho danh mục: giá trị là id, kèm kiểu hiển thị để vẽ biểu tượng cạnh nhãn. */
export function categoryOption(
  c: Pick<Category, 'id' | 'name' | 'icon' | 'color'>,
  cfg: AppConfig,
  label: string = c.name,
): { value: string; label: string; look: CategoryLook } {
  return { value: c.id, label, look: categoryLook(c, cfg) };
}
