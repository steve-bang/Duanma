import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import { DomainError, type Account, type Txn } from '@pfm/domain';
import {
  configureAmountSuffixes,
  formatDate,
  formatMoney,
  localToday,
  parseAmountInput,
  parseDateInput,
  parseSignedAmountInput,
} from '../src/logic/format';
import { validateTxnForm, type TxnFormState } from '../src/logic/txnForm';
import { readyOrEmpty, stateFromError } from '../src/logic/screenState';
import { buildCategoryBreakdown, buildHome } from '../src/logic/homeVm';

const au = { version: 1, createdAt: 'x', updatedAt: 'x' };
const acc = (id: string, openingMinor: number, over: Partial<Account> = {}): Account => ({ id, userId: 'u', name: id, kind: 'bank', currency: 'VND', openingMinor, allowNegative: false, archived: false, ...au, ...over });
const M = 1_000_000;

describe('định dạng', () => {
  it('VND, ngoại tệ, số âm, ẩn số dư', () => {
    expect(formatMoney(1_234_567, 'VND', cfg)).toBe('1.234.567 ₫');
    expect(formatMoney(125_000, 'USD', cfg)).toBe('1.250,00 USD');
    expect(formatMoney(-5_000, 'VND', cfg)).toBe('−5.000 ₫');
    expect(formatMoney(5, 'USD', cfg)).toBe('0,05 USD');
    expect(formatMoney(1, 'VND', cfg, true)).toBe('••••• ₫');
  });
  it('đọc ngày DD/MM/YYYY', () => {
    expect(parseDateInput('04/12/2026')).toBe('2026-12-04');
    expect(parseDateInput('4/1/2026')).toBe('2026-01-04');
    expect(parseDateInput('31/02/2026')).toBeNull();
    expect(parseDateInput('2026-12-04')).toBeNull();
  });
  it('đọc số tiền người dùng gõ', () => {
    expect(parseAmountInput('1.500.000', 0)).toBe(1_500_000);
    expect(parseAmountInput('1250,5', 2)).toBe(125_050);
    expect(parseAmountInput('1250,555', 2)).toBeNull();
    expect(parseAmountInput('12,5', 0)).toBeNull();
    expect(parseAmountInput('abc', 0)).toBeNull();
    expect(parseAmountInput('', 0)).toBeNull();
    expect(parseAmountInput('-5', 0)).toBeNull();
  });
  it('ngày hiển thị và ngày địa phương', () => {
    expect(formatDate('2026-12-04')).toBe('04/12/2026');
    expect(localToday(new Date(2026, 11, 4, 23, 59))).toBe('2026-12-04');
  });
});

describe('biểu mẫu giao dịch', () => {
  const accounts = [acc('A', M), acc('B', 0), acc('W', 0, { currency: 'USD' })];
  const base: TxnFormState = { kind: 'expense', amountText: '50.000', accountId: 'A', categoryId: 'food', dateText: '04/12/2026', note: ' cà phê ', feeText: '', idempotencyKey: 'k' };
  it('hợp lệ → đầu vào gọn, có khóa chống trùng', () => {
    expect(validateTxnForm(base, accounts, cfg)).toEqual({ ok: true, input: { type: 'expense', accountId: 'A', categoryId: 'food', amountMinor: 50_000, date: '2026-12-04', description: 'cà phê', idempotencyKey: 'k' } });
  });
  it('ngày sai định dạng', () => {
    expect(validateTxnForm({ ...base, dateText: '2026-12-04' }, accounts, cfg)).toMatchObject({ ok: false, errors: { date: 'error.date_invalid' } });
  });
  it('số tiền 0/rỗng, thiếu tài khoản, thiếu danh mục', () => {
    const r = validateTxnForm({ ...base, amountText: '0', accountId: undefined, categoryId: undefined }, accounts, cfg);
    expect(r).toEqual({ ok: false, errors: { amount: 'error.amount_zero', account: 'error.account_missing', category: 'error.category_missing' } });
  });
  it('chuyển khoản: cùng tài khoản, khác tiền tệ, có phí', () => {
    const t: TxnFormState = { ...base, kind: 'transfer', toAccountId: 'A', categoryId: undefined };
    expect(validateTxnForm(t, accounts, cfg)).toMatchObject({ ok: false, errors: { toAccount: 'error.transfer_same_account' } });
    // Khác tiền tệ: không còn bị chặn, nhưng bắt buộc nhập số tiền nhận (D-69).
    expect(validateTxnForm({ ...t, toAccountId: 'W' }, accounts, cfg)).toMatchObject({ ok: false, errors: { toAmount: 'error.amount_zero' } });
    expect(validateTxnForm({ ...t, toAccountId: 'B', feeText: '1.000' }, accounts, cfg, 'fee')).toMatchObject({ ok: true, fee: { amountMinor: 1_000, categoryId: 'fee' } });
  });
  it('số tiền vượt giới hạn cấu hình', () => {
    expect(validateTxnForm({ ...base, amountText: '9999999999999999' }, accounts, cfg)).toMatchObject({ ok: false, errors: { amount: 'error.amount_too_large' } });
  });
});

describe('trạng thái màn hình', () => {
  it('ánh xạ lỗi', () => {
    expect(stateFromError(new Error('x'), false)).toEqual({ kind: 'offline' });
    expect(stateFromError(new DomainError('permission_denied'), true)).toEqual({ kind: 'forbidden' });
    expect(stateFromError(new Error('boom'), true)).toEqual({ kind: 'error', message: 'boom' });
    expect(readyOrEmpty([], true)).toEqual({ kind: 'empty' });
    expect(readyOrEmpty([1], false)).toEqual({ kind: 'ready', data: [1] });
  });
});

describe('số liệu Trang chủ (dùng công thức chung)', () => {
  const accounts = [acc('A', 10 * M), acc('B', 5 * M), acc('Z', 1 * M, { archived: true })];
  const txns: Txn[] = [
    { id: '1', type: 'income', userId: 'u', accountId: 'A', categoryId: 'salary', amountMinor: 30 * M, date: '2026-12-01', ...au },
    { id: '2', type: 'expense', userId: 'u', accountId: 'A', categoryId: 'food', amountMinor: 2 * M, date: '2026-12-02', ...au },
    { id: '3', type: 'expense', userId: 'u', accountId: 'B', categoryId: 'rent', amountMinor: 3 * M, date: '2026-12-03', ...au },
    { id: '4', type: 'transfer', userId: 'u', fromAccountId: 'A', toAccountId: 'B', amountMinor: 4 * M, date: '2026-12-03', ...au },
  ];
  it('tổng số dư chỉ tài khoản hoạt động; thu chi không gồm chuyển khoản; Net Worth gồm tài khoản lưu trữ', () => {
    const h = buildHome(accounts, txns, [], [], [], '2026-12-04', cfg);
    expect(h.totalBalanceMinor).toBe(10 * M + 30 * M - 2 * M - 4 * M + (5 * M + 4 * M - 3 * M));
    expect(h.incomeMinor).toBe(30 * M);
    expect(h.expenseMinor).toBe(5 * M);
    expect(h.netMinor).toBe(25 * M);
    expect(h.netWorthMinor).toBe(h.totalBalanceMinor + 1 * M);
    expect(h.accounts.map((x) => x.account.id)).toEqual(['A', 'B']);
  });
  it('phân tích theo danh mục sắp xếp giảm dần, tỷ lệ cộng 100', () => {
    const b = buildCategoryBreakdown(accounts, txns, [], '2026-12', '2026-12-04', cfg);
    expect(b.map((x) => x.categoryId)).toEqual(['rent', 'food']);
    expect(b.reduce((s, x) => s + x.pct, 0)).toBeCloseTo(100);
  });
});

describe('tỷ giá nhập tay', () => {
  it('đọc và hiển thị theo định dạng Việt', async () => {
    const { parseRateInput, formatRate } = await import('../src/logic/rateInput');
    expect(parseRateInput('25.380,5')).toBe('25380.5');
    expect(parseRateInput('25380')).toBe('25380');
    expect(parseRateInput('0')).toBeNull();
    expect(parseRateInput('abc')).toBeNull();
    expect(parseRateInput('')).toBeNull();
    expect(formatRate('25380.5')).toBe('25.380,5');
  });
});

describe('nhập số dư có dấu âm', () => {
  it('chấp nhận dấu - hoặc −, giữ nguyên quy tắc định dạng', async () => {
    const { parseSignedAmountInput } = await import('../src/logic/format');
    expect(parseSignedAmountInput('-5.000.000', 0)).toBe(-5_000_000);
    expect(parseSignedAmountInput('−1.250,5', 2)).toBe(-125_050);
    expect(parseSignedAmountInput('2.000', 0)).toBe(2000);
    expect(parseSignedAmountInput('-0', 0)).toBe(0);
    expect(parseSignedAmountInput('abc', 0)).toBeNull();
  });
});

describe('ô nhập tiền dùng chung hậu tố từ cấu hình (D-73)', () => {
  it('"5tr", "50k", "1,5tr" hợp lệ ở mọi ô nhập khi runtime đã nạp cấu hình; chưa nạp thì chỉ nhận số thuần', () => {
    expect(parseAmountInput('5tr', 0)).toBeNull();
    configureAmountSuffixes(cfg.txn.amountSuffixes);
    try {
      expect(parseAmountInput('5tr', 0)).toBe(5_000_000);
      expect(parseAmountInput('50k', 0)).toBe(50_000);
      expect(parseAmountInput('1,5tr', 0)).toBe(1_500_000);
      expect(parseSignedAmountInput('-2tr', 0)).toBe(-2_000_000);
      expect(parseAmountInput('abc', 0)).toBeNull();
    } finally {
      configureAmountSuffixes(undefined);
    }
  });
});
