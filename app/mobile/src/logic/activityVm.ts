/**
 * Mục đích: tìm kiếm và lọc danh sách giao dịch theo từ khóa, loại, tài khoản — logic thuần, không phụ thuộc UI.
 * Quy tắc liên quan: TXN-BR-020 (lọc/tìm), TXN-BR-021 (mới nhất trước).
 * Phụ thuộc: @pfm/domain.
 */
import type { AppConfig } from '@pfm/config';
import { monthRange, type Account, type Category, type Txn } from '@pfm/domain';
import { t } from '@pfm/i18n';
import { categoryLook, type CategoryLook } from './categoryStyle';
import { formatDate, formatMoney } from './format';
import { describeTxn } from './txnRow';

export interface ActivityFilter {
  query: string;
  type: Txn['type'] | 'all';
  accountId: string | 'all';
  categoryId: string | 'all';
  /** Khoảng ngày (ISO, gồm cả hai đầu); bỏ trống = không giới hạn phía đó. */
  from?: string;
  to?: string;
}

export const EMPTY_FILTER: ActivityFilter = {
  query: '',
  type: 'all',
  accountId: 'all',
  categoryId: 'all',
};

/** Số điều kiện trong sheet bộ lọc đang áp (loại, tài khoản, danh mục, khoảng ngày; không tính từ khóa). */
export function sheetFilterCount(f: ActivityFilter): number {
  return (
    Number(f.type !== 'all') +
    Number(f.accountId !== 'all') +
    Number(f.categoryId !== 'all') +
    Number(f.from !== undefined || f.to !== undefined)
  );
}

/** Có đang áp bộ lọc nào không (để hiện nút "xóa bộ lọc"). */
export function isFiltering(f: ActivityFilter): boolean {
  return f.query.trim() !== '' || sheetFilterCount(f) > 0;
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
      if (f.categoryId !== 'all' && !('categoryId' in x && x.categoryId === f.categoryId)) return false;
      if (f.from && x.date < f.from) return false;
      if (f.to && x.date > f.to) return false;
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

export type TxnTileVm =
  | { kind: 'category'; look: CategoryLook }
  | { kind: 'icon'; icon: 'transfer' | 'refund' | 'adjustment' | 'debt' };

export interface ActivityRowVm {
  id: string;
  version: number;
  title: string;
  subtitle: string;
  amountText: string;
  kind: 'income' | 'expense' | 'transfer' | 'neutral';
  tile: TxnTileVm;
  isDebt: boolean;
}

export interface ActivityGroup {
  date: string;
  /** "Hôm nay · 04/12", "Hôm qua · 03/12", "Thứ Ba · 01/12". */
  label: string;
  /** Thu − chi của ngày (chỉ các khoản bằng tiền tệ gốc); null khi ngày không có khoản thu/chi nào để cộng. */
  totalText: string | null;
  totalKind: 'income' | 'expense' | 'neutral';
  rows: ActivityRowVm[];
}

function dayLabel(date: string, today: string): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const short = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
  const prev = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, Number(today.slice(8, 10)) - 1));
  const yesterday = prev.toISOString().slice(0, 10);
  const head =
    date === today
      ? t('txn.date.today')
      : date === yesterday
        ? t('txn.date.yesterday')
        : t(`weekday.${new Date(Date.UTC(y, m - 1, d)).getUTCDay()}` as 'weekday.0');
  // Khác năm hiện tại thì ghi đủ ngày/tháng/năm để không nhầm.
  return `${head} · ${date.slice(0, 4) === today.slice(0, 4) ? short : formatDate(date)}`;
}

/** Gom giao dịch (đã lọc, mới nhất trước) theo ngày, dựng dòng hiển thị và tổng thu−chi của ngày. */
export function groupByDay(
  txns: Txn[],
  accounts: Account[],
  categories: Category[],
  today: string,
  cfg: AppConfig,
): ActivityGroup[] {
  const groups: ActivityGroup[] = [];
  const nets: number[] = [];
  const counted: boolean[] = [];
  const accOf = (id: string) => accounts.find((a) => a.id === id);
  for (const x of txns) {
    let g = groups[groups.length - 1];
    if (!g || g.date !== x.date) {
      g = { date: x.date, label: dayLabel(x.date, today), totalText: null, totalKind: 'neutral', rows: [] };
      groups.push(g);
      nets.push(0);
      counted.push(false);
    }
    const i = groups.length - 1;
    const d = describeTxn(x, accounts, categories, cfg);
    const cat = 'categoryId' in x ? categories.find((c) => c.id === x.categoryId) : undefined;
    const accName = 'accountId' in x ? (accOf(x.accountId)?.name ?? '') : '';
    const typeTitle = t(`txn.type.${x.type}` as 'txn.type.expense');
    const noteOrNone = x.description?.trim() || '';
    let title: string;
    let subtitle: string;
    let tile: TxnTileVm;
    switch (x.type) {
      case 'income':
      case 'expense': {
        const catName = cat?.name ?? t('txn.no_category');
        title = noteOrNone || catName;
        subtitle = [noteOrNone ? catName : '', accName].filter(Boolean).join(' · ');
        tile = { kind: 'category', look: categoryLook(cat ?? { id: x.categoryId ?? x.id }, cfg) };
        break;
      }
      case 'transfer':
        title = noteOrNone || typeTitle;
        subtitle = d.subtitle;
        tile = { kind: 'icon', icon: 'transfer' };
        break;
      case 'refund':
        title = noteOrNone || typeTitle;
        subtitle = accName;
        tile = { kind: 'icon', icon: 'refund' };
        break;
      case 'adjustment':
        title = typeTitle;
        subtitle = x.reason;
        tile = { kind: 'icon', icon: 'adjustment' };
        break;
      default:
        title = typeTitle;
        subtitle = accName;
        tile = { kind: 'icon', icon: 'debt' };
    }
    g.rows.push({
      id: x.id, version: x.version, title, subtitle, amountText: d.amountText, kind: d.kind, tile,
      isDebt: x.type === 'debt_repayment',
    });
    const cur = 'accountId' in x ? accOf(x.accountId)?.currency : undefined;
    if ((x.type === 'income' || x.type === 'refund' || x.type === 'expense') && cur === cfg.baseCurrency) {
      nets[i]! += x.type === 'expense' ? -x.amountMinor : x.amountMinor;
      counted[i] = true;
    }
  }
  groups.forEach((g, i) => {
    if (!counted[i]) return;
    const n = nets[i]!;
    g.totalKind = n > 0 ? 'income' : n < 0 ? 'expense' : 'neutral';
    g.totalText = `${n > 0 ? '+' : n < 0 ? '−' : ''}${formatMoney(Math.abs(n), cfg.baseCurrency, cfg)}`;
  });
  return groups;
}

/** Tháng (YYYY-MM) mà bộ lọc đang chọn trọn vẹn; null khi không lọc khoảng ngày hoặc khoảng tùy chọn khác một tháng. */
export function monthOfFilter(f: Pick<ActivityFilter, 'from' | 'to'>): string | null {
  if (!f.from || !f.to) return null;
  const key = f.from.slice(0, 7);
  const r = monthRange(key);
  return r.start === f.from && r.end === f.to ? key : null;
}

/** Gán (hoặc bỏ khi null) khoảng ngày của một tháng vào bộ lọc. */
export function withMonth(f: ActivityFilter, key: string | null): ActivityFilter {
  if (key === null) return { ...f, from: undefined, to: undefined };
  const r = monthRange(key);
  return { ...f, from: r.start, to: r.end };
}
