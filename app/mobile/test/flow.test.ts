/**
 * Luồng chính đầu-cuối trên tầng dữ liệu thật (SQLite bộ nhớ): đăng ký → tạo tài khoản → ghi giao dịch → xem số liệu
 * → xóa mềm → khôi phục. Không kiểm được ở đây: chuyển màn, bàn phím, Face ID (cần thử trên máy thật).
 */
import { describe, expect, it } from 'vitest';
import { AuthService, pbkdf2Hasher } from '@pfm/data';
import { cfg, memoryDriver, newId, setup } from '../../data/test/helpers';
import { buildHome } from '../src/logic/homeVm';
import { describeTxn } from '../src/logic/txnRow';
import { validateTxnForm } from '../src/logic/txnForm';
import { migrate } from '@pfm/data';

describe('luồng chính', () => {
  it('đăng ký rồi đăng nhập', async () => {
    const db = memoryDriver();
    migrate(db);
    const auth = new AuthService(db, cfg, pbkdf2Hasher(cfg.passwordHashIterations), newId, () => new Date().toISOString());
    const id = await auth.register('sang@example.com', 'matkhau123');
    expect(await auth.login('sang@example.com', 'matkhau123')).toBe(id);
    await expect(auth.login('sang@example.com', 'sai')).rejects.toThrow();
  });

  it('nhập → lưu → xem → xóa → khôi phục', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
    const food = ledger.createCategory({ name: 'Ăn uống', type: 'expense' });
    const today = '2026-12-04';
    const form = { kind: 'expense' as const, amountText: '50.000', accountId: a.id, categoryId: food.id, dateText: '04/12/2026', note: '', feeText: '', idempotencyKey: 'k1' };
    const r = validateTxnForm(form, repos.listAccounts(), cfg);
    if (!r.ok) throw new Error('form');
    const t1 = ledger.createTxn(r.input as never);
    ledger.createTxn(r.input as never); // bấm Lưu hai lần: vẫn một giao dịch
    expect(repos.listTxns()).toHaveLength(1);

    const home = () => buildHome(repos.listAccounts(), repos.listTxns(), [], [], [], today, cfg);
    expect(home().totalBalanceMinor).toBe(950_000);
    expect(home().expenseMinor).toBe(50_000);
    expect(describeTxn(t1, repos.listAccounts(), repos.listCategories(), cfg).amountText).toBe('−50.000 ₫');

    ledger.deleteTxn(t1.id, t1.version);
    expect(home().totalBalanceMinor).toBe(1_000_000);
    ledger.restoreTxn(t1.id);
    expect(home().totalBalanceMinor).toBe(950_000);
  });

  it('chuyển khoản kèm phí: thu/chi chỉ tính phí', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({ name: 'A', kind: 'bank', currency: 'VND', openingMinor: 1_000_000 });
    const b = ledger.createAccount({ name: 'B', kind: 'bank', currency: 'VND', openingMinor: 0 });
    const fee = ledger.createCategory({ name: 'Phí', type: 'expense' });
    const r = validateTxnForm(
      { kind: 'transfer', amountText: '200.000', accountId: a.id, toAccountId: b.id, dateText: '04/12/2026', note: '', feeText: '1.000', idempotencyKey: 'k2' },
      repos.listAccounts(), cfg, fee.id,
    );
    if (!r.ok) throw new Error('form');
    ledger.createTxn(r.input as never, r.fee);
    const h = buildHome(repos.listAccounts(), repos.listTxns(), [], [], [], '2026-12-04', cfg);
    expect(h.expenseMinor).toBe(1_000);
    expect(h.totalBalanceMinor).toBe(999_000);
  });

  it('ngoại tệ: thiếu tỷ giá thì có ghi chú và không cộng; có tỷ giá thì quy đổi', () => {
    const { ledger, repos } = setup();
    ledger.createAccount({ name: 'VND', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
    ledger.createAccount({ name: 'USD', kind: 'bank', currency: 'USD', openingMinor: 10_000 }); // 100,00 USD
    const home = () => buildHome(repos.listAccounts(), repos.listTxns(), [], [], repos.listRates(), '2026-12-04', cfg);
    expect(home().totalBalanceMinor).toBe(1_000_000);
    expect(home().notes.length).toBeGreaterThan(0);
    ledger.setManualRate('USD', '25000');
    expect(home().totalBalanceMinor).toBe(1_000_000 + 2_500_000);
    expect(home().notes).toEqual([]);
  });
});


describe('đổi mật khẩu (luồng qua AuthService)', () => {
  it('sai mật khẩu hiện tại bị từ chối; mật khẩu yếu bị từ chối; đổi được rồi đăng nhập bằng mật khẩu mới', async () => {
    const { db } = setup();
    const auth = new AuthService(db, cfg, pbkdf2Hasher(cfg.passwordHashIterations), newId, () => new Date().toISOString());
    const uid = await auth.register('doi@x.vn', 'matkhau123');
    await expect(auth.changePassword(uid, 'sai-mat-khau1', 'matkhau456')).rejects.toMatchObject({ code: 'permission_denied' });
    await expect(auth.changePassword(uid, 'matkhau123', 'yeu')).rejects.toMatchObject({ code: 'invalid_input' });
    await auth.changePassword(uid, 'matkhau123', 'matkhau456');
    await expect(auth.login('doi@x.vn', 'matkhau123')).rejects.toBeDefined();
    expect(await auth.login('doi@x.vn', 'matkhau456')).toBe(uid);
  });
});

describe('hoàn tiền đầu-cuối (biểu mẫu → dịch vụ → báo cáo)', () => {
  it('hoàn liên kết giảm chi ròng; hoàn quá phần còn lại bị chặn', () => {
    const { ledger, repos } = setup();
    const a = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 1_000_000 });
    const c = ledger.createCategory({ name: 'Mua sắm', type: 'expense' });
    const e = ledger.createTxn({ type: 'expense', accountId: a.id, categoryId: c.id, amountMinor: 100_000, date: '2026-12-01' });
    const base = { kind: 'refund' as const, accountId: a.id, refundOfId: e.id, dateText: '03/12/2026', note: '', feeText: '', idempotencyKey: 'r1' };
    const ok = validateTxnForm({ ...base, amountText: '40.000' }, repos.listAccounts(), cfg);
    if (!ok.ok) throw new Error('form');
    ledger.createTxn(ok.input as never);
    expect(ledger.balances().get(a.id)).toBe(1_000_000 - 100_000 + 40_000);
    const over = validateTxnForm({ ...base, amountText: '70.000', idempotencyKey: 'r2' }, repos.listAccounts(), cfg);
    if (!over.ok) throw new Error('form');
    expect(() => ledger.createTxn(over.input as never)).toThrow(/refund_exceeds/);
  });
});
