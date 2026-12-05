/**
 * Mục đích: dựng dữ liệu màn Tài khoản (ACC-01/02): tổng số dư, dòng từng tài khoản, giao dịch của một tài khoản.
 * Quy tắc: ACC-BR-006 (số dư = số dư ban đầu + giao dịch), tổng chỉ gồm tài khoản đang hoạt động, quy đổi về tiền tệ gốc (CUR-BR-007).
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { allBalances, netWorth, type Account, type FxNote, type FxRate, type Txn } from '@pfm/domain';

export interface AccountRowVm {
  account: Account;
  balanceMinor: number;
}

export interface AccountListVm {
  /** Tổng số dư tài khoản đang hoạt động theo tiền tệ gốc. */
  totalMinor: number;
  /** Ghi chú quy đổi (thiếu tỷ giá…) để hiện cạnh tổng. */
  notes: FxNote[];
  active: AccountRowVm[];
  archived: AccountRowVm[];
}

export function accountList(
  accounts: Account[],
  txns: Txn[],
  rates: FxRate[],
  today: string,
  cfg: AppConfig,
): AccountListVm {
  const bal = allBalances(accounts, txns);
  const row = (a: Account): AccountRowVm => ({ account: a, balanceMinor: bal.get(a.id) ?? 0 });
  const active = accounts.filter((a) => !a.archived);
  const cash = netWorth(active, txns, [], [], rates, today, cfg);
  return {
    totalMinor: cash.cashMinor,
    notes: cash.notes,
    active: active.map(row),
    archived: accounts.filter((a) => a.archived).map(row),
  };
}

/** Giao dịch liên quan tới một tài khoản (chuyển khoản tính cả bên gửi và bên nhận; điều chỉnh số dư tính). */
export function accountTxns(accountId: string, txns: Txn[]): Txn[] {
  return txns.filter((x) =>
    x.type === 'transfer'
      ? x.fromAccountId === accountId || x.toAccountId === accountId
      : 'accountId' in x && x.accountId === accountId,
  );
}
