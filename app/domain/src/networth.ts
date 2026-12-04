/**
 * Mục đích: Net Worth = Cash + Other Assets - Liabilities; quản lý tài sản, nợ và trả nợ.
 * Quy tắc liên quan: NW-BR-001..013, AST-BR-004/008/009/010, LIA-BR-003/009..012, GBR-013.
 * Phụ thuộc: ./ledger, ./fx, ./types, ./errors, ./money, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import type { ISODate } from './dates';
import { DomainError } from './errors';
import { sumInBase, type FxNote } from './fx';
import { allBalances } from './ledger';
import type { FxRate } from './money';
import type { Account, Asset, Liability, Txn } from './types';

export interface NetWorth {
  cashMinor: number;
  otherAssetsMinor: number;
  liabilitiesMinor: number;
  netWorthMinor: number;
  /** Phần ngoại tệ đã quy đổi / bị loại (CUR-BR-007). */
  notes: FxNote[];
}

/** Loại tài sản bị cấm vì là tiền mặt/tài khoản (tránh tính trùng, AST-BR-009). */
const CASH_LIKE = new Set(['cash', 'bank', 'ewallet', 'savings_account']);

/** Kiểm tra khai báo tài sản. */
export function validateAsset(a: Pick<Asset, 'type' | 'valueMinor'>): void {
  if (CASH_LIKE.has(a.type)) throw new DomainError('invalid_input', 'cash-like asset');
  if (!Number.isInteger(a.valueMinor) || a.valueMinor < 0) throw new DomainError('amount_negative');
}

/**
 * Tính Net Worth hiện tại. Tài khoản lưu trữ còn số dư vẫn tính (NW-BR-012); tài sản
 * ngừng sở hữu không tính (NW-BR-011); Net Worth được phép âm (NW-BR-010).
 */
export function netWorth(
  accounts: Account[],
  txns: Txn[],
  assets: Asset[],
  liabilities: Liability[],
  rates: FxRate[],
  today: ISODate,
  cfg: AppConfig,
): NetWorth {
  const live = accounts.filter((a) => !a.deletedAt);
  const bal = allBalances(live, txns);
  const cash = sumInBase(
    live.map((a) => ({ minor: bal.get(a.id) ?? 0, currency: a.currency })),
    rates,
    today,
    cfg,
  );
  const oa = sumInBase(
    assets
      .filter((a) => a.owned && !a.deletedAt)
      .map((a) => ({ minor: a.valueMinor, currency: a.currency })),
    rates,
    today,
    cfg,
  );
  const li = sumInBase(
    liabilities
      .filter((l) => !l.deletedAt)
      .map((l) => ({ minor: l.outstandingMinor, currency: l.currency })),
    rates,
    today,
    cfg,
  );
  const notes = [...cash.notes];
  for (const n of [...oa.notes, ...li.notes])
    if (!notes.some((x) => x.currency === n.currency && x.reason === n.reason)) notes.push(n);
  return {
    cashMinor: cash.totalMinor,
    otherAssetsMinor: oa.totalMinor,
    liabilitiesMinor: li.totalMinor,
    netWorthMinor: cash.totalMinor + oa.totalMinor - li.totalMinor,
    notes,
  };
}

/**
 * Ghi nhận trả nợ: gốc giảm tiền và giảm nợ (không phải chi phí); lãi là Expense riêng.
 * @returns khoản nợ sau khi trả; về 0 thì chuyển Settled (LIA-BR-012)
 */
export function applyPrincipalPayment(
  l: Liability,
  principalMinor: number,
  nowIso: string,
): Liability {
  if (!Number.isInteger(principalMinor) || principalMinor <= 0)
    throw new DomainError('amount_zero');
  if (principalMinor > l.outstandingMinor) throw new DomainError('invalid_input', 'exceeds debt');
  const out = l.outstandingMinor - principalMinor;
  return {
    ...l,
    outstandingMinor: out,
    status: out === 0 ? 'settled' : 'active',
    version: l.version + 1,
    updatedAt: nowIso,
  };
}
