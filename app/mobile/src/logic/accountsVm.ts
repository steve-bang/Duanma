/**
 * Mục đích: dựng dữ liệu màn Tài khoản (ACC-01/02): tổng số dư, dòng từng tài khoản, giao dịch của một tài khoản.
 * Quy tắc: ACC-BR-006 (số dư = số dư ban đầu + giao dịch), tổng chỉ gồm tài khoản đang hoạt động, quy đổi về tiền tệ gốc (CUR-BR-007).
 * Phụ thuộc: @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { allBalances, diffDays, findRate, netWorth, sumInBase, type Account, type FxNote, type FxRate, type Txn } from '@pfm/domain';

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

export interface ForeignInfo {
  /** Tỷ giá đang áp dụng (chuỗi thập phân) và ngày hiệu lực; undefined nếu thiếu tỷ giá. */
  rate?: { value: string; asOf: string; source: 'auto' | 'manual'; ageDays: number };
  /** Số tiền quy đổi về tiền tệ gốc; undefined nếu thiếu tỷ giá (không đoán). */
  convertedMinor?: number;
}

/** Thông tin quy đổi của tài khoản ngoại tệ (CUR-03); null nếu tài khoản dùng tiền tệ gốc. */
export function foreignInfo(
  account: Pick<Account, 'currency'>,
  balanceMinor: number,
  rates: FxRate[],
  today: string,
  cfg: AppConfig,
): ForeignInfo | null {
  if (account.currency === cfg.baseCurrency) return null;
  const r = findRate(rates, account.currency, cfg.baseCurrency, today);
  if (!r) return {};
  const sum = sumInBase([{ minor: balanceMinor, currency: account.currency }], rates, today, cfg);
  return {
    rate: { value: r.rate, asOf: r.asOf, source: r.source, ageDays: diffDays(r.asOf, today) },
    convertedMinor: sum.totalMinor,
  };
}

export interface CurrencyRowVm {
  currency: string;
  accountCount: number;
  /** Tổng số dư theo tiền tệ gốc của dòng (đơn vị nhỏ nhất của chính tiền tệ đó). */
  nativeMinor: number;
  /** Quy đổi về tiền tệ gốc; undefined khi thiếu tỷ giá (không đoán). */
  convertedMinor?: number;
  rate?: string;
  ageDays?: number;
  status: 'base' | 'ok' | 'stale' | 'missing';
}
export interface CurrencyBreakdownVm {
  totalMinor: number;
  rows: CurrencyRowVm[];
  /** Tiền tệ chưa có tỷ giá nên chưa nằm trong tổng. */
  missing: string[];
  /** Ngày hiệu lực mới nhất trong các tỷ giá đang dùng (để ghi "Theo tỷ giá ngày …"). */
  asOf?: string;
}

/** Tổng quy đổi và chi tiết theo từng tiền tệ (CUR-04/07); tiền tệ gốc đứng đầu, còn lại theo thứ tự cấu hình. */
export function currencyBreakdown(accounts: Account[], txns: Txn[], rates: FxRate[], today: string, cfg: AppConfig): CurrencyBreakdownVm {
  const bal = allBalances(accounts, txns);
  const active = accounts.filter((a) => !a.archived);
  const order = cfg.currencies.map((c) => c.code);
  const codes = [...new Set(active.map((a) => a.currency))].sort(
    (a, b) => (a === cfg.baseCurrency ? -1 : b === cfg.baseCurrency ? 1 : order.indexOf(a) - order.indexOf(b)),
  );
  let asOf: string | undefined;
  const rows = codes.map((cur): CurrencyRowVm => {
    const mine = active.filter((a) => a.currency === cur);
    const nativeMinor = mine.reduce((s, a) => s + (bal.get(a.id) ?? 0), 0);
    if (cur === cfg.baseCurrency) return { currency: cur, accountCount: mine.length, nativeMinor, convertedMinor: nativeMinor, status: 'base' };
    const r = findRate(rates, cur, cfg.baseCurrency, today);
    if (!r) return { currency: cur, accountCount: mine.length, nativeMinor, status: 'missing' };
    if (!asOf || r.asOf > asOf) asOf = r.asOf;
    const ageDays = diffDays(r.asOf, today);
    const stale = r.source === 'auto' && ageDays > cfg.fxStaleAfterDays;
    return {
      currency: cur,
      accountCount: mine.length,
      nativeMinor,
      convertedMinor: sumInBase([{ minor: nativeMinor, currency: cur }], rates, today, cfg).totalMinor,
      rate: r.rate,
      ageDays,
      status: stale ? 'stale' : 'ok',
    };
  });
  return {
    totalMinor: rows.reduce((s, r) => s + (r.convertedMinor ?? 0), 0),
    rows,
    missing: rows.filter((r) => r.status === 'missing').map((r) => r.currency),
    asOf,
  };
}
