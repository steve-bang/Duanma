import { describe, expect, it } from 'vitest';
import { cfg, setup } from '../../data/test/helpers';
import { buildEditPatch, initialEditForm, isEditable } from '../src/logic/txnEdit';
import { buildReport, monthLabel, shiftMonth } from '../src/logic/reportVm';

describe('sửa giao dịch', () => {
  it('khởi tạo biểu mẫu, chỉ vá trường đổi, lưu qua dịch vụ có tăng version', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
    const c = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const c2 = ledger.createCategory({ name: 'Xe', type: 'expense' });
    const t = ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: c.id, amountMinor: 50_000, date: '2026-12-03' } as never);
    const accs = repos.listAccounts();
    const f = initialEditForm(t, accs, cfg);
    expect(f).toMatchObject({ amountText: '50.000', dateText: '03/12/2026', categoryId: c.id });
    expect(buildEditPatch(t, f, accs, cfg)).toEqual({ ok: true, patch: {} });
    const r = buildEditPatch(t, { ...f, amountText: '70.000', categoryId: c2.id, note: 'xăng' }, accs, cfg);
    if (!r.ok) throw new Error('form');
    expect(r.patch).toEqual({ amountMinor: 70_000, categoryId: c2.id, description: 'xăng' });
    const n = ledger.editTxn(t.id, r.patch, t.version);
    expect(n.version).toBe(t.version + 1);
    expect(ledger.balances().get(a.id)).toBe(930_000);
    expect(() => ledger.editTxn(t.id, { amountMinor: 1 }, t.version)).toThrow(); // phiên bản cũ
  });
  it('lỗi biểu mẫu và loại không sửa được', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
    const c = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const t = ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: c.id, amountMinor: 5_000, date: '2026-12-03' } as never);
    const r = buildEditPatch(t, { amountText: '0', dateText: '99/99/2026', note: '' }, repos.listAccounts(), cfg);
    expect(r).toEqual({ ok: false, errors: { amount: 'error.amount_zero', date: 'error.date_invalid', category: 'error.category_missing' } });
    expect(isEditable(t)).toBe(true);
    expect(isEditable({ ...t, type: 'adjustment' } as never)).toBe(false);
  });
});

describe('báo cáo theo tháng', () => {
  it('chuyển tháng qua năm, so sánh kỳ, tháng trước rỗng → pct null', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(monthLabel('2026-12')).toBe('12/2026');
    const { ledger, repos } = setup();
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 10_000_000 });
    const c = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: c.id, amountMinor: 100_000, date: '2026-11-10' } as never);
    ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: c.id, amountMinor: 150_000, date: '2026-12-02' } as never);
    const r = buildReport(repos.listAccounts(), repos.listTxns(), [], '2026-12', '2026-12-04', cfg);
    expect(r.expenseMinor).toBe(150_000);
    expect(r.vsPrev.expense).toEqual({ delta: 50_000, pct: 0.5 });
    expect(r.prevHasData).toBe(true);
    const e = buildReport(repos.listAccounts(), repos.listTxns(), [], '2026-11', '2026-12-04', cfg);
    expect(e.prevHasData).toBe(false);
    expect(e.vsPrev.expense.pct).toBeNull();
  });
});
