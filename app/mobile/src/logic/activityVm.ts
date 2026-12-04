/**
 * Mục đích: tìm kiếm và lọc danh sách giao dịch theo từ khóa, loại, tài khoản — logic thuần, không phụ thuộc UI.
 * Quy tắc liên quan: TXN-BR-020 (lọc/tìm), TXN-BR-021 (mới nhất trước).
 * Phụ thuộc: @pfm/domain.
 */
import type { Account, Category, Txn } from '@pfm/domain';

export interface ActivityFilter {
  query: string;
  type: Txn['type'] | 'all';
  accountId: string | 'all';
}

export const EMPTY_FILTER: ActivityFilter = { query: '', type: 'all', accountId: 'all' };

/** Có đang áp bộ lọc nào không (để hiện nút "xóa bộ lọc"). */
export function isFiltering(f: ActivityFilter): boolean {
  return f.query.trim() !== '' || f.type !== 'all' || f.accountId !== 'all';
}

/** Bỏ dấu và hạ chữ thường để tìm không phân biệt dấu/hoa thường (tiếng Việt). */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * Lọc và sắp xếp giao dịch (mới nhất trước).
 * Từ khóa khớp với ghi chú, tên danh mục, tên tài khoản.
 * @returns danh sách mới, không sửa đầu vào
 */
export function filterTxns(
  txns: Txn[],
  accounts: Account[],
  categories: Category[],
  f: ActivityFilter,
): Txn[] {
  const q = fold(f.query.trim());
  const accName = (id?: string) => accounts.find((a) => a.id === id)?.name ?? '';
  const catName = (id?: string) => categories.find((c) => c.id === id)?.name ?? '';
  return txns
    .filter((x) => {
      if (f.type !== 'all' && x.type !== f.type) return false;
      if (f.accountId !== 'all') {
        const ids = x.type === 'transfer' ? [x.fromAccountId, x.toAccountId] : [accountOf(x)];
        if (!ids.includes(f.accountId)) return false;
      }
      if (!q) return true;
      const hay = [
        x.description ?? '',
        'categoryId' in x ? catName(x.categoryId) : '',
        x.type === 'transfer' ? `${accName(x.fromAccountId)} ${accName(x.toAccountId)}` : accName(accountOf(x)),
      ].join(' ');
      return fold(hay).includes(q);
    })
    .sort((a, b) =>
      a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt.localeCompare(a.createdAt),
    );
}

function accountOf(x: Txn): string {
  return 'accountId' in x ? x.accountId : '';
}
