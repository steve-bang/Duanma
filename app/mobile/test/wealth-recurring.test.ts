import { describe, expect, it } from 'vitest';
import { WealthService } from '@pfm/data';
import { cfg, newId, setup } from '../../data/test/helpers';
import { buildSchedule, buildWealth, changeHistory, valuationHistory } from '../src/logic/wealthVm';
import {
  parsePercent, validateAdjustForm, validateAssetForm, validateLiabilityForm, validateRepayForm, validateRevalueForm,
} from '../src/logic/wealthForm';
import { buildPending, buildRuleRows, nextDue, validateRuleForm, type RuleFormState } from '../src/logic/recurringVm';

describe('biểu mẫu tài sản/nợ', () => {
  it('tài sản: tên, giá trị, ngày tùy chọn', () => {
    expect(validateAssetForm({ name: ' Căn hộ ', type: 'real_estate', valueText: '2.000.000.000', currency: 'VND', dateText: '' }, cfg)).toEqual({ ok: true, input: { name: 'Căn hộ', type: 'real_estate', valueMinor: 2_000_000_000, currency: 'VND', acquiredOn: undefined } });
    expect(validateAssetForm({ name: '', type: 'gold', valueText: 'x', currency: 'VND', dateText: '31/02/2026' }, cfg)).toEqual({ ok: false, errors: { name: 'error.name_required', value: 'error.amount_format', date: 'error.date_invalid' } });
    expect(validateRevalueForm({ valueText: '5', dateText: '04/12/2026', note: ' ', currency: 'VND' }, cfg)).toEqual({ ok: true, valueMinor: 5, asOf: '2026-12-04', note: undefined });
  });
  it('nợ: dư nợ > 0, lãi suất kiểu Việt, trả gốc không vượt dư nợ, cập nhật cần lý do', () => {
    expect(parsePercent('9,5')).toBe(9.5);
    expect(parsePercent('')).toBeUndefined();
    expect(parsePercent('abc')).toBeNull();
    expect(validateLiabilityForm({ name: 'Vay', type: 'car_loan', outstandingText: '236.000.000', currency: 'VND', rateText: '9,5', dueText: '' }, cfg)).toMatchObject({ ok: true, input: { outstandingMinor: 236_000_000, annualRatePct: 9.5 } });
    expect(validateLiabilityForm({ name: 'Vay', type: 'car_loan', outstandingText: '0', currency: 'VND', rateText: '-1', dueText: '' }, cfg)).toEqual({ ok: false, errors: { outstanding: 'error.amount_zero', rate: 'error.rate_invalid' } });
    expect(validateRepayForm({ principalText: '4.000.000', interestText: '1.000.000', currency: 'VND' }, 10_000_000, cfg)).toEqual({ ok: true, principalMinor: 4_000_000, interestMinor: 1_000_000 });
    expect(validateRepayForm({ principalText: '20.000.000', interestText: '', currency: 'VND' }, 10_000_000, cfg)).toEqual({ ok: false, errors: { principal: 'error.repay_exceeds' } });
    expect(validateAdjustForm('230.000.000', ' ', 'VND', cfg)).toEqual({ ok: false, errors: { reason: 'error.reason_required' } });
    expect(validateAdjustForm('0', 'Tất toán', 'VND', cfg)).toEqual({ ok: true, newMinor: 0, reason: 'Tất toán' });
  });
});

describe('số liệu Tài sản ròng và lịch trả nợ', () => {
  it('nhóm nợ, tỷ lệ đã trả, Net Worth; lịch sử mới nhất trước; lịch trả cần lãi suất', () => {
    const s = setup();
    const w = new WealthService(s.repos, cfg, s.clk, newId);
    const acc = s.ledger.createAccount({ name: 'Bank', kind: 'bank', currency: 'VND', openingMinor: 100_000_000 });
    const a = w.createAsset({ name: 'Xe', type: 'vehicle', valueMinor: 600_000_000, currency: 'VND' });
    w.revalue(a.id, 580_000_000, '2026-12-04', 'Khấu hao');
    const l = w.createLiability({ name: 'Vay xe', type: 'car_loan', outstandingMinor: 200_000_000, currency: 'VND', annualRatePct: 9 });
    const old = w.createLiability({ name: 'Cũ', type: 'other', outstandingMinor: 10, currency: 'VND' });
    s.ledger.repayDebt(l.id, acc.id, 50_000_000);
    s.ledger.repayDebt(old.id, acc.id, 10);
    const g = w.createLiability({ name: 'Lưu trữ', type: 'other', outstandingMinor: 1_000, currency: 'VND' });
    w.setLiabilityArchived(g.id, true);
    const vm = buildWealth(s.repos.listAccounts(), s.repos.listTxns(), s.repos.listAssets(), s.repos.listLiabilities(), s.repos.listLiabilityChanges(), [], '2026-12-04', cfg);
    expect(vm.liabilities.active.map((r) => r.liability.name)).toEqual(['Vay xe']);
    expect(vm.liabilities.settled.map((r) => r.liability.name)).toEqual(['Cũ']);
    expect(vm.liabilities.archived.map((r) => r.liability.name)).toEqual(['Lưu trữ']);
    expect(vm.liabilities.active[0]!.paidPct).toBeCloseTo(25);
    expect(vm.nw.cashMinor).toBe(100_000_000 - 50_000_000 - 10);
    expect(vm.nw.netWorthMinor).toBe(vm.nw.cashMinor + 580_000_000 - 150_000_000 - 1_000);
    expect(valuationHistory(s.repos.listAssetValuations(a.id))[0]!.valueMinor).toBe(580_000_000);
    expect(changeHistory(s.repos.listLiabilityChanges(l.id)).map((c) => c.kind)).toEqual(['repayment', 'initial']);
    const rows = buildSchedule(vm.liabilities.active[0]!.liability, 12)!;
    expect(rows).toHaveLength(12);
    expect(rows[11]!.balanceAfterMinor).toBe(0);
    expect(buildSchedule(old ? s.repos.getLiability(g.id)! : old, 12)).toBeNull(); // không có lãi suất
    expect(buildSchedule(vm.liabilities.active[0]!.liability, 0)).toBeNull();
  });
});

describe('định kỳ: hiển thị và biểu mẫu', () => {
  const rule = (over = {}) => ({ id: 'r1', userId: 'u', name: 'Tiền nhà', kind: 'expense' as const, amountMinor: 100, categoryId: 'c', accountId: 'a', frequency: 'month' as const, interval: 1, startDate: '2026-01-31', mode: 'ask' as const, status: 'active' as const, processedThrough: null, ...over });
  it('lần tới neo theo ngày bắt đầu, cuối tháng thiếu ngày; dừng/kết thúc không có lần tới', () => {
    expect(nextDue(rule(), '2026-12-04')).toBe('2026-12-31');
    expect(nextDue(rule({ startDate: '2026-01-31' }), '2026-02-01')).toBe('2026-02-28');
    expect(nextDue(rule({ endDate: '2026-06-01' }), '2026-12-04')).toBeUndefined();
    const rows = buildRuleRows([rule({ id: 'e', name: 'B', status: 'ended' }), rule({ id: 'p', name: 'A', status: 'paused' }), rule()], '2026-12-04');
    expect(rows.map((r) => r.rule.id)).toEqual(['r1', 'p', 'e']);
    expect(rows.map((r) => r.nextDue)).toEqual(['2026-12-31', undefined, undefined]);
  });
  it('lần chờ xác nhận, cũ nhất trước, bỏ lần của quy tắc không còn', () => {
    const snap = { kind: 'expense' as const, amountMinor: 1, categoryId: 'c', accountId: 'a', name: 'x' };
    const p = buildPending([rule()], [
      { ruleId: 'r1', dueDate: '2026-12-04', status: 'pending', snapshot: snap, failure: 'insufficient_balance' },
      { ruleId: 'r1', dueDate: '2026-11-04', status: 'pending', snapshot: snap },
      { ruleId: 'r1', dueDate: '2026-10-04', status: 'skipped', snapshot: snap },
      { ruleId: 'gone', dueDate: '2026-09-04', status: 'pending', snapshot: snap },
    ]);
    expect(p.map((x) => [x.occurrence.dueDate, x.failure])).toEqual([['2026-11-04', undefined], ['2026-12-04', 'insufficient_balance']]);
  });
  it('biểu mẫu quy tắc trả nợ: danh mục lãi là khoản chi, luôn chế độ hỏi, mang mã khoản nợ', () => {
    const s = setup();
    const a = s.ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 1 });
    const exp = s.ledger.createCategory({ name: 'Lãi vay', type: 'expense' });
    const inc = s.ledger.createCategory({ name: 'Lương', type: 'income' });
    const f: RuleFormState = { name: 'Trả nợ xe', kind: 'debt', liabilityId: 'l1', amountText: '1.120.000', accountId: a.id, categoryId: exp.id, frequency: 'month', intervalText: '1', startText: '10/12/2026', endText: '', mode: 'auto' };
    expect(validateRuleForm(f, s.repos.listAccounts(), s.repos.listCategories(), cfg)).toMatchObject({ ok: true, input: { kind: 'debt', liabilityId: 'l1', mode: 'ask', amountMinor: 1_120_000 } });
    expect(validateRuleForm({ ...f, categoryId: inc.id }, s.repos.listAccounts(), s.repos.listCategories(), cfg)).toMatchObject({ ok: false, errors: { category: 'error.category_missing' } });
  });
  it('biểu mẫu quy tắc', () => {
    const s = setup();
    const a = s.ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 1 });
    const exp = s.ledger.createCategory({ name: 'Nhà', type: 'expense' });
    const inc = s.ledger.createCategory({ name: 'Lương', type: 'income' });
    const f: RuleFormState = { name: ' Tiền nhà ', kind: 'expense', amountText: '5.000.000', accountId: a.id, categoryId: exp.id, frequency: 'month', intervalText: '1', startText: '05/12/2026', endText: '', mode: 'ask' };
    expect(validateRuleForm(f, s.repos.listAccounts(), s.repos.listCategories(), cfg)).toMatchObject({ ok: true, input: { name: 'Tiền nhà', amountMinor: 5_000_000, startDate: '2026-12-05', interval: 1 } });
    expect(validateRuleForm({ ...f, name: '', amountText: '0', categoryId: inc.id, intervalText: '0', startText: 'x', endText: '01/01/2020' }, s.repos.listAccounts(), s.repos.listCategories(), cfg)).toEqual({ ok: false, errors: { name: 'error.name_required', amount: 'error.amount_zero', category: 'error.category_missing', interval: 'recurring.error.interval', start: 'error.date_invalid' } });
    expect(validateRuleForm({ ...f, endText: '01/01/2026' }, s.repos.listAccounts(), s.repos.listCategories(), cfg)).toMatchObject({ ok: false, errors: { end: 'recurring.error.end_before_start' } });
  });
});
