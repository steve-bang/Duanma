/**
 * Mục đích: dựng dòng hiển thị cho một giao dịch (số tiền có dấu, loại màu, mô tả phụ) — logic thuần.
 * Quy tắc liên quan: TXN-BR (chuyển khoản không phải thu/chi), ACC-BR-011 (điều chỉnh có dấu), LIA-BR-010.
 * Phụ thuộc: @pfm/domain, @pfm/config, @pfm/i18n, ./format.
 */
import type { AppConfig } from '@pfm/config';
import type { Account, Category, Txn } from '@pfm/domain';
import { t } from '@pfm/i18n';
import { formatMoney } from './format';

export interface TxnRow {
  amountText: string;
  kind: 'income' | 'expense' | 'transfer' | 'neutral';
  subtitle: string;
}

/** Dòng hiển thị: dấu +/− đi kèm màu để không chỉ dựa vào màu (truy cập). */
export function describeTxn(
  x: Txn,
  accounts: Account[],
  categories: Category[],
  cfg: AppConfig,
): TxnRow {
  const acc = (id: string) => accounts.find((a) => a.id === id);
  const cat = (id?: string) => categories.find((c) => c.id === id)?.name ?? t('txn.no_category');
  const fmt = (v: number, a?: Account) =>
    formatMoney(Math.abs(v), a?.currency ?? cfg.baseCurrency, cfg);
  switch (x.type) {
    case 'income':
      return {
        amountText: `+${fmt(x.amountMinor, acc(x.accountId))}`,
        kind: 'income',
        subtitle: `${cat(x.categoryId)} · ${acc(x.accountId)?.name ?? ''}`,
      };
    case 'expense':
      return {
        amountText: `−${fmt(x.amountMinor, acc(x.accountId))}`,
        kind: 'expense',
        subtitle: `${cat(x.categoryId)} · ${acc(x.accountId)?.name ?? ''}`,
      };
    case 'refund':
      return {
        amountText: `+${fmt(x.amountMinor, acc(x.accountId))}`,
        kind: 'income',
        subtitle: `${t('txn.type.refund')} · ${acc(x.accountId)?.name ?? ''}`,
      };
    case 'transfer':
      return {
        amountText: fmt(x.amountMinor, acc(x.fromAccountId)),
        kind: 'transfer',
        subtitle: `${acc(x.fromAccountId)?.name ?? ''} → ${acc(x.toAccountId)?.name ?? ''}`,
      };
    case 'adjustment':
      return {
        amountText: `${x.deltaMinor < 0 ? '−' : '+'}${fmt(x.deltaMinor, acc(x.accountId))}`,
        kind: 'neutral',
        subtitle: `${t('txn.type.adjustment')} · ${x.reason}`,
      };
    case 'debt_repayment':
      return {
        amountText: `−${fmt(x.amountMinor, acc(x.accountId))}`,
        kind: 'neutral',
        subtitle: `${t('txn.type.debt_repayment')} · ${acc(x.accountId)?.name ?? ''}`,
      };
  }
}
