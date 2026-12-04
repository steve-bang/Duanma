/** Mục đích: dữ liệu mẫu dùng chung cho test domain (không phải dữ liệu nghiệp vụ thật). */
import { defaultConfig } from '@pfm/config';
import type { Account, Category, Txn } from '../src';

export const cfg = defaultConfig;
export const NOW = '2026-12-04T00:00:00Z';
export const TODAY = '2026-12-04';
const audit = { version: 1, createdAt: NOW, updatedAt: NOW };

export const acc = (id: string, openingMinor: number, over: Partial<Account> = {}): Account => ({
  id,
  userId: 'u1',
  name: id,
  kind: 'bank',
  currency: 'VND',
  openingMinor,
  allowNegative: false,
  archived: false,
  ...audit,
  ...over,
});
export const cat = (
  id: string,
  type: 'income' | 'expense',
  over: Partial<Category> = {},
): Category => ({
  id,
  userId: null,
  name: id,
  type,
  isDefault: true,
  archived: false,
  ...audit,
  ...over,
});
export const exp = (
  id: string,
  accountId: string,
  amountMinor: number,
  date: string,
  categoryId = 'food',
): Txn => ({
  id,
  type: 'expense',
  userId: 'u1',
  accountId,
  categoryId,
  amountMinor,
  date,
  ...audit,
});
export const inc = (id: string, accountId: string, amountMinor: number, date: string): Txn => ({
  id,
  type: 'income',
  userId: 'u1',
  accountId,
  categoryId: 'salary',
  amountMinor,
  date,
  ...audit,
});
export const xfer = (
  id: string,
  fromAccountId: string,
  toAccountId: string,
  amountMinor: number,
  date: string,
  toAmountMinor?: number,
): Txn => ({
  id,
  type: 'transfer',
  userId: 'u1',
  fromAccountId,
  toAccountId,
  amountMinor,
  toAmountMinor,
  date,
  ...audit,
});
