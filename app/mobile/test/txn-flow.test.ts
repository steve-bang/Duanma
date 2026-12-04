import { describe, expect, it } from 'vitest';
import { defaultConfig } from '@pfm/config';
import type { Account, Txn } from '@pfm/domain';
import { amountToText, configureTimeZone, localToday, parseAmountText } from '../src/logic/format';
import {
  amountError,
  duplicateForm,
  quickDateText,
  resolveNamedCategory,
  suggestDefaults,
  validateTxnForm,
  type TxnFormState,
} from '../src/logic/txnForm';
import { buildEditPatch, initialEditForm } from '../src/logic/txnEdit';
import { validateBudgetForm, validateContribution, validateGoalForm } from '../src/logic/planForm';
import { budgetAlerts, levelOf, newlyCrossed, type BudgetRow } from '../src/logic/planVm';

const S = defaultConfig.txn.amountSuffixes;
const acc = (id: string, archived = false): Account =>
  ({ id, userId: 'u', name: id, kind: 'bank', currency: 'VND', openingMinor: 0, allowNegative: false, archived }) as Account;
const base: TxnFormState = {
  kind: 'expense',
  amountText: '50k',
  accountId: 'a',
  categoryId: 'c',
  dateText: '02/01/2026',
  note: '',
  feeText: '',
  idempotencyKey: 'k',
};

describe('đọc số tiền (D-62)', () => {
  it('nhóm nghìn đúng, thập phân bằng dấu phẩy', () => {
    expect(parseAmountText('1.500.000', 0)).toEqual({ ok: true, minor: 1_500_000 });
    expect(parseAmountText('1250,5', 2)).toEqual({ ok: true, minor: 125_050 });
  });
  it('sai định dạng được phân biệt với rỗng/bằng 0', () => {
    expect(parseAmountText('1.5', 0)).toEqual({ ok: false, reason: 'format' });
    expect(parseAmountText('50,5', 0)).toEqual({ ok: false, reason: 'format' });
    expect(parseAmountText('abc', 0)).toEqual({ ok: false, reason: 'format' });
    expect(parseAmountText('  ', 0)).toEqual({ ok: false, reason: 'empty' });
    expect(parseAmountText('0', 0)).toEqual({ ok: true, minor: 0 });
  });
  it('hậu tố theo cấu hình: 50k, 1,5tr, 1.5tr, 2tỷ; không có hậu tố thì không nhận', () => {
    expect(parseAmountText('50k', 0, S)).toEqual({ ok: true, minor: 50_000 });
    expect(parseAmountText('1,5tr', 0, S)).toEqual({ ok: true, minor: 1_500_000 });
    expect(parseAmountText('1.5TR', 0, S)).toEqual({ ok: true, minor: 1_500_000 });
    expect(parseAmountText('2tỷ', 0, S)).toEqual({ ok: true, minor: 2_000_000_000 });
    expect(parseAmountText('0,0001k', 0, S)).toEqual({ ok: false, reason: 'format' });
    expect(parseAmountText('50k', 0)).toEqual({ ok: false, reason: 'format' });
    expect(parseAmountText('99999999999999999999', 0)).toEqual({ ok: false, reason: 'overflow' });
  });
  it('amountError: định dạng, bằng 0, quá lớn', () => {
    expect(amountError(parseAmountText('abc', 0), 100)).toBe('error.amount_format');
    expect(amountError(parseAmountText('0', 0), 100)).toBe('error.amount_zero');
    expect(amountError(parseAmountText('101', 0), 100)).toBe('error.amount_too_large');
    expect(amountError(parseAmountText('50', 0), 100)).toBeUndefined();
  });
  it('amountToText quay lại đúng chuỗi nhập', () => {
    expect(amountToText(1_500_000, 0)).toBe('1.500.000');
    expect(amountToText(125_050, 2)).toBe('1.250,50');
    expect(amountToText(5, 2)).toBe('0,05');
  });
});

describe('form giao dịch (D-62)', () => {
  it('"50k" hợp lệ; "abc" báo sai định dạng, không phải "bằng 0"', () => {
    const ok = validateTxnForm(base, [acc('a')], defaultConfig);
    expect(ok.ok && ok.input.amountMinor).toBe(50_000);
    const bad = validateTxnForm({ ...base, amountText: 'abc' }, [acc('a')], defaultConfig);
    expect(!bad.ok && bad.errors.amount).toBe('error.amount_format');
  });
  it('phí: sai định dạng báo ở ô phí; thiếu danh mục phí báo thiếu danh mục', () => {
    const t = { ...base, kind: 'transfer' as const, toAccountId: 'b', categoryId: undefined, feeText: '5k' };
    const accs = [acc('a'), acc('b')];
    const ok = validateTxnForm(t, accs, defaultConfig, 'fee-cat');
    expect(ok.ok && ok.fee).toEqual({ amountMinor: 5_000, categoryId: 'fee-cat' });
    const bad = validateTxnForm({ ...t, feeText: 'x' }, accs, defaultConfig, 'fee-cat');
    expect(!bad.ok && bad.errors.fee).toBe('error.amount_format');
  });
  it('resolveNamedCategory: dùng lại, khôi phục, tạo mới (không phân biệt hoa thường)', () => {
    const cats = [
      { id: '1', name: 'Cà phê', type: 'expense' as const, archived: false },
      { id: '2', name: 'Xăng', type: 'expense' as const, archived: true },
    ];
    expect(resolveNamedCategory(cats, ' cà PHÊ ', 'expense')).toEqual({ kind: 'use', id: '1' });
    expect(resolveNamedCategory(cats, 'xăng', 'expense')).toEqual({ kind: 'restore', id: '2' });
    expect(resolveNamedCategory(cats, 'Cà phê', 'income')).toEqual({ kind: 'create' });
  });
  it('suggestDefaults: lấy từ giao dịch gần nhất còn dùng được; một tài khoản thì chọn luôn', () => {
    const mk = (id: string, accountId: string, categoryId: string, extra: Partial<Txn> = {}) =>
      ({ id, type: 'expense', accountId, categoryId, amountMinor: 1, date: '2026-01-01', ...extra }) as Txn;
    const txns = [mk('t3', 'x', 'c9'), mk('t2', 'a', 'c2', { feeOfId: 'tr' }), mk('t1', 'a', 'c1')];
    const accounts = [acc('a'), acc('b')];
    const cats = [
      { id: 'c1', type: 'expense' as const, archived: false },
      { id: 'c2', type: 'expense' as const, archived: false },
    ];
    // t3 dùng tài khoản không còn; t2 là khoản phí (bỏ qua) → t1
    expect(suggestDefaults(txns, accounts, cats, 'expense')).toEqual({ accountId: 'a', categoryId: 'c1' });
    expect(suggestDefaults([], [acc('only')], cats, 'expense')).toEqual({ accountId: 'only' });
    expect(suggestDefaults([], accounts, cats, 'expense')).toEqual({});
  });
  it('quickDateText và duplicateForm', () => {
    const now = new Date(2026, 2, 1, 10);
    expect(quickDateText('today', now)).toBe('01/03/2026');
    expect(quickDateText('yesterday', now)).toBe('28/02/2026');
    const x = { id: 't', type: 'expense', accountId: 'a', categoryId: 'c', amountMinor: 1_500_000, date: '2026-01-01', description: 'ghi chú' } as Txn;
    const d = duplicateForm(x, [acc('a')], defaultConfig, now, 'newkey');
    expect(d).toMatchObject({ kind: 'expense', amountText: '1.500.000', accountId: 'a', categoryId: 'c', dateText: '01/03/2026', note: 'ghi chú', idempotencyKey: 'newkey' });
    expect(duplicateForm({ ...x, type: 'refund' } as unknown as Txn, [acc('a')], defaultConfig, now, 'k')).toBeUndefined();
  });
});

describe('sửa giao dịch: đổi tài khoản (D-62)', () => {
  const x = { id: 't', type: 'expense', accountId: 'a', categoryId: 'c', amountMinor: 50_000, date: '2026-01-02', version: 1 } as Txn;
  it('chỉ đưa accountId vào bản vá khi đổi; không đổi thì không có', () => {
    const accs = [acc('a'), acc('b')];
    const f = initialEditForm(x, accs, defaultConfig);
    expect(f.accountId).toBe('a');
    const same = buildEditPatch(x, f, accs, defaultConfig);
    expect(same.ok && same.patch).toEqual({});
    const moved = buildEditPatch(x, { ...f, accountId: 'b' }, accs, defaultConfig);
    expect(moved.ok && moved.patch).toEqual({ accountId: 'b' });
  });
  it('số tiền gõ "1tr" được nhận khi sửa', () => {
    const accs = [acc('a')];
    const f = { ...initialEditForm(x, accs, defaultConfig), amountText: '1tr' };
    const r = buildEditPatch(x, f, accs, defaultConfig);
    expect(r.ok && r.patch).toEqual({ amountMinor: 1_000_000 });
  });
});

describe('múi giờ ứng dụng (D-63)', () => {
  it('ranh giới ngày/tháng theo Asia/Ho_Chi_Minh, không theo giờ máy', () => {
    try {
      configureTimeZone('Asia/Ho_Chi_Minh');
      // 17:30 UTC 31/12 = 00:30 ngày 01/01 giờ Việt Nam
      expect(localToday(new Date('2026-12-31T17:30:00Z'))).toBe('2027-01-01');
      expect(localToday(new Date('2026-12-31T16:59:00Z'))).toBe('2026-12-31');
      configureTimeZone('UTC');
      expect(localToday(new Date('2026-12-31T17:30:00Z'))).toBe('2026-12-31');
      configureTimeZone('Không/Hợp_lệ'); // múi giờ sai → quay về giờ máy, không văng lỗi
      expect(localToday(new Date('2026-06-15T12:00:00Z'))).toMatch(/^2026-06-1[5-6]$/);
      configureTimeZone('Asia/Ho_Chi_Minh');
      expect(quickDateText('yesterday', new Date('2026-12-31T17:30:00Z'))).toBe('31/12/2026');
    } finally {
      configureTimeZone(undefined);
    }
  });
});

describe('ngân sách: mức cảnh báo và form (D-63)', () => {
  const row = (id: string, ratio: number, over: number, crossed: number[]) =>
    ({
      budget: { id },
      scopeNames: null,
      level: levelOf({ usageRatio: ratio, overMinor: over }, 0.8, 1),
      progress: { usageRatio: ratio, overMinor: over, crossed },
    }) as unknown as BudgetRow;
  it('đúng hạn mức là "đã dùng hết", chỉ vượt khi chi quá', () => {
    expect(levelOf({ usageRatio: 0.5, overMinor: 0 }, 0.8, 1)).toBe('ok');
    expect(levelOf({ usageRatio: 0.8, overMinor: 0 }, 0.8, 1)).toBe('warn');
    expect(levelOf({ usageRatio: 1, overMinor: 0 }, 0.8, 1)).toBe('reached');
    expect(levelOf({ usageRatio: 1.01, overMinor: 5 }, 0.8, 1)).toBe('over');
  });
  it('budgetAlerts bỏ mức ok, cao nhất trước; newlyCrossed chỉ báo ngưỡng mới chạm', () => {
    const a = row('a', 0.5, 0, []);
    const b = row('b', 0.85, 0, [0.8]);
    const c = row('c', 1.2, 10, [0.8, 1]);
    expect(budgetAlerts([a, b, c]).map((r) => r.budget.id)).toEqual(['c', 'b']);
    const before = [row('a', 0.7, 0, []), row('b', 0.85, 0, [0.8])];
    const after = [row('a', 0.82, 0, [0.8]), row('b', 0.9, 0, [0.8])];
    expect(newlyCrossed(before, after).map((r) => r.budget.id)).toEqual(['a']);
  });
  it('form ngân sách/mục tiêu/đóng góp nhận "5tr", báo sai định dạng riêng', () => {
    expect(validateBudgetForm({ amountText: '5tr', total: true, categoryIds: [] }, defaultConfig)).toEqual({ ok: true, amountMinor: 5_000_000, scope: 'total' });
    const bad = validateBudgetForm({ amountText: 'abc', total: true, categoryIds: [] }, defaultConfig);
    expect(!bad.ok && bad.errors.amount).toBe('error.amount_format');
    expect(validateContribution('200k', defaultConfig)).toEqual({ ok: true, amountMinor: 200_000 });
    expect(validateContribution('x', defaultConfig)).toEqual({ ok: false, error: 'error.amount_format' });
    const g = validateGoalForm({ name: 'Xe', targetText: '10tr', currentText: '1,5tr', dateText: '' }, defaultConfig);
    expect(g.ok && g.input).toMatchObject({ targetMinor: 10_000_000, currentMinor: 1_500_000 });
  });
});

describe('chuyển khoản khác tiền tệ', () => {
  const usd = { ...acc('u'), currency: 'USD' } as Account;
  const vnd = acc('v');
  const tr: TxnFormState = { ...base, kind: 'transfer', accountId: 'v', toAccountId: 'u', amountText: '2.500.000', categoryId: undefined };
  it('bắt buộc nhập số tiền nhận, theo tiền tệ tài khoản nhận', () => {
    const miss = validateTxnForm(tr, [vnd, usd], defaultConfig);
    expect(miss.ok).toBe(false);
    if (!miss.ok) expect(miss.errors.toAmount).toBeDefined();
    const ok = validateTxnForm({ ...tr, toAmountText: '100' }, [vnd, usd], defaultConfig);
    expect(ok.ok && ok.input).toMatchObject({ amountMinor: 2_500_000, toAmountMinor: 10_000 });
  });
  it('cùng tiền tệ không gửi số tiền nhận', () => {
    const r = validateTxnForm({ ...tr, toAccountId: 'v2', toAmountText: '5' }, [vnd, acc('v2')], defaultConfig);
    expect(r.ok && 'toAmountMinor' in r.input).toBe(false);
  });
  it('sửa giao dịch: cả số tiền nhận được vá; bỏ trống bị chặn', () => {
    const x = { id: 't', type: 'transfer', fromAccountId: 'v', toAccountId: 'u', amountMinor: 2_500_000, toAmountMinor: 10_000, date: '2026-01-02', version: 1 } as unknown as Txn;
    const f = initialEditForm(x, [vnd, usd], defaultConfig);
    expect(f.toAmountText).toBe('100,00');
    const r = buildEditPatch(x, { ...f, toAmountText: '101' }, [vnd, usd], defaultConfig);
    expect(r.ok && r.patch).toEqual({ toAmountMinor: 10_100 });
    expect(buildEditPatch(x, { ...f, toAmountText: '' }, [vnd, usd], defaultConfig).ok).toBe(false);
  });
});
