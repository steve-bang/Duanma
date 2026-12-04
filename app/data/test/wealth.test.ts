import { describe, expect, it } from 'vitest';
import { DomainError, netWorth } from '@pfm/domain';
import { resolveConfig } from '@pfm/config';
import { LedgerService, RecurringService, Repos, WealthService } from '../src';
import { cfg, newId, setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};
const env = () => {
  const s = setup();
  return { ...s, w: new WealthService(s.repos, cfg, s.clk, newId) };
};
const nw = (s: ReturnType<typeof env>) =>
  netWorth(
    s.repos.listAccounts(),
    s.repos.listTxns(),
    s.repos.listAssets(),
    s.repos.listLiabilities(),
    [],
    '2026-12-04',
    cfg,
  );

describe('tài sản', () => {
  it('tạo, định giá lại có lịch sử, lưu trữ làm Net Worth giảm, khôi phục', () => {
    const e = env();
    const a = e.w.createAsset({
      name: 'Căn hộ',
      type: 'real_estate',
      valueMinor: 2_000_000_000,
      currency: 'VND',
    });
    expect(nw(e).otherAssetsMinor).toBe(2_000_000_000);
    e.w.revalue(a.id, 2_100_000_000, '2026-12-04', 'Định giá lại');
    expect(e.repos.listAssets()[0]!.valueMinor).toBe(2_100_000_000);
    e.w.revalue(a.id, 1_900_000_000, '2026-06-01'); // nhập bù quá khứ: chỉ vào lịch sử
    expect(e.repos.listAssets()[0]!.valueMinor).toBe(2_100_000_000);
    expect(e.repos.listAssetValuations(a.id).map((v) => [v.kind, v.valueMinor])).toEqual([
      ['update', 1_900_000_000],
      ['initial', 2_000_000_000],
      ['update', 2_100_000_000],
    ]);
    e.w.setAssetOwned(a.id, false);
    expect(nw(e).otherAssetsMinor).toBe(0);
    expect(code(() => e.w.revalue(a.id, 1))).toBe('invalid_input');
    e.w.setAssetOwned(a.id, true);
    expect(nw(e).otherAssetsMinor).toBe(2_100_000_000);
  });
  it('luật: loại từ cấu hình, không tài sản kiểu tiền, số tiền, ngày tương lai, tiền tệ', () => {
    const { w } = env();
    const ok = { name: 'x', type: 'gold', valueMinor: 1, currency: 'VND' };
    expect(code(() => w.createAsset({ ...ok, type: 'bank' }))).toBe('invalid_input');
    expect(code(() => w.createAsset({ ...ok, type: 'khong-co' }))).toBe('invalid_input');
    expect(code(() => w.createAsset({ ...ok, name: ' ' }))).toBe('invalid_input');
    expect(code(() => w.createAsset({ ...ok, valueMinor: -1 }))).toBe('amount_negative');
    expect(code(() => w.createAsset({ ...ok, currency: 'XYZ' }))).toBe('invalid_input');
    const a = w.createAsset(ok);
    expect(code(() => w.revalue(a.id, 5, '2027-01-01'))).toBe('future_date');
    expect(w.editAsset(a.id, { name: 'Vàng SJC' }).name).toBe('Vàng SJC');
    expect(code(() => w.editAsset(a.id, { type: 'cash' }))).toBe('invalid_input');
  });
  it('cấu hình có thể đổi danh sách loại', () => {
    const s = setup();
    const c2 = resolveConfig({ ...cfg, assetTypes: ['crypto'] });
    const w = new WealthService(s.repos, c2, s.clk, newId);
    expect(
      w.createAsset({ name: 'BTC', type: 'crypto', valueMinor: 1, currency: 'VND' }).type,
    ).toBe('crypto');
    expect(
      code(() => w.createAsset({ name: 'x', type: 'gold', valueMinor: 1, currency: 'VND' })),
    ).toBe('invalid_input');
  });
});

describe('khoản nợ', () => {
  it('tạo, cập nhật dư nợ có lý do (không tạo giao dịch), trả nợ, tất toán, lưu trữ vẫn tính Net Worth', () => {
    const e = env();
    const acc = e.ledger.createAccount({
      name: 'Bank',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 500_000_000,
    });
    const fee = e.ledger.createCategory({ name: 'Lãi', type: 'expense' });
    const l = e.w.createLiability({
      name: 'Vay xe',
      type: 'car_loan',
      outstandingMinor: 236_000_000,
      currency: 'VND',
      annualRatePct: 9.5,
    });
    expect(nw(e).liabilitiesMinor).toBe(236_000_000);
    expect(code(() => e.w.adjustOutstanding(l.id, 230_000_000, ' '))).toBe('invalid_input');
    e.w.adjustOutstanding(l.id, 230_000_000, 'Theo sao kê');
    expect(e.repos.listTxns()).toHaveLength(0);
    e.ledger.repayDebt(l.id, acc.id, 4_000_000, { amountMinor: 1_000_000, categoryId: fee.id });
    expect(e.repos.getLiability(l.id)!.outstandingMinor).toBe(226_000_000);
    expect(e.repos.listLiabilityChanges(l.id).map((c) => c.kind)).toEqual([
      'initial',
      'update',
      'repayment',
    ]);
    e.w.setLiabilityArchived(l.id, true);
    expect(nw(e).liabilitiesMinor).toBe(226_000_000); // NW-BR-012
    e.w.setLiabilityArchived(l.id, false);
    e.ledger.repayDebt(l.id, acc.id, 226_000_000);
    expect(e.repos.getLiability(l.id)!.status).toBe('settled');
    e.w.adjustOutstanding(l.id, 5, 'Phát sinh thêm');
    expect(e.repos.getLiability(l.id)!.status).toBe('active');
  });
  it('luật: loại, dư nợ > 0, lãi suất, tiền tệ tài khoản trả, vượt dư nợ', () => {
    const e = env();
    const usd = e.ledger.createAccount({
      name: 'USD',
      kind: 'bank',
      currency: 'USD',
      openingMinor: 100_000,
    });
    const ok = { name: 'x', type: 'consumer_loan', outstandingMinor: 1000, currency: 'VND' };
    expect(code(() => e.w.createLiability({ ...ok, type: 'khac-la' }))).toBe('invalid_input');
    expect(code(() => e.w.createLiability({ ...ok, outstandingMinor: 0 }))).toBe('amount_zero');
    expect(code(() => e.w.createLiability({ ...ok, annualRatePct: -1 }))).toBe('invalid_input');
    const l = e.w.createLiability(ok);
    expect(code(() => e.ledger.repayDebt(l.id, usd.id, 10))).toBe('currency_mismatch');
    const vnd = e.ledger.createAccount({
      name: 'V',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 5000,
    });
    expect(code(() => e.ledger.repayDebt(l.id, vnd.id, 2000))).toBe('invalid_input');
    expect(e.w.editLiability(l.id, { name: 'Vay A', annualRatePct: 12 }).annualRatePct).toBe(12);
  });
  it('không truy cập chéo người dùng', () => {
    const e = env();
    const l = e.w.createLiability({
      name: 'x',
      type: 'other',
      outstandingMinor: 5,
      currency: 'VND',
    });
    const w2 = new WealthService(new Repos(e.db, 'u2'), cfg, e.clk, newId);
    expect(code(() => w2.adjustOutstanding(l.id, 1, 'x'))).toBe('invalid_input');
  });
});

describe('giao dịch định kỳ: dịch vụ', () => {
  const rule = (e: ReturnType<typeof setup>, over = {}) => {
    const acc =
      e.repos.listAccounts()[0] ??
      e.ledger.createAccount({
        name: 'Ví',
        kind: 'cash',
        currency: 'VND',
        openingMinor: 1_000_000,
      });
    const cat =
      e.repos.listCategories().find((c) => c.type === 'expense') ??
      e.ledger.createCategory({ name: 'Nhà', type: 'expense' });
    return {
      name: 'Tiền nhà',
      kind: 'expense' as const,
      amountMinor: 100_000,
      categoryId: cat.id,
      accountId: acc.id,
      frequency: 'month' as const,
      interval: 1,
      startDate: '2026-12-04',
      mode: 'ask' as const,
      ...over,
    };
  };
  it('tạo → sinh lần chờ → xác nhận/bỏ qua; tạm dừng không sinh; tiếp tục không bù', () => {
    const e = setup();
    const r = e.recurring.createRule(rule(e));
    expect(e.recurring.run().occurrences.map((o) => [o.dueDate, o.status])).toEqual([
      ['2026-12-04', 'pending'],
    ]);
    const t = e.recurring.confirm(r.id, '2026-12-04', 120_000);
    expect(t.type === 'expense' && t.amountMinor).toBe(120_000);
    e.recurring.setRuleStatus(r.id, 'pause');
    e.clk.set('2027-03-10T03:00:00.000Z');
    expect(e.recurring.run().occurrences).toHaveLength(0);
    e.recurring.setRuleStatus(r.id, 'resume');
    expect(e.recurring.run().occurrences).toHaveLength(0); // không bù các lần đã lỡ
    expect(e.recurring.setRuleStatus(r.id, 'end').status).toBe('ended');
    expect(code(() => e.recurring.updateRule(r.id, { amountMinor: 1 }))).toBe('invalid_input');
  });
  it('luật: số tiền, danh mục khác loại, tài khoản lưu trữ, sửa chỉ áp dụng lần sau, giới hạn gói', () => {
    const e = setup();
    expect(code(() => e.recurring.createRule(rule(e, { amountMinor: 0 })))).toBe('amount_zero');
    const income = e.ledger.createCategory({ name: 'Lương', type: 'income' });
    expect(code(() => e.recurring.createRule(rule(e, { categoryId: income.id })))).toBe(
      'category_mismatch',
    );
    const r = e.recurring.createRule(rule(e));
    e.recurring.run();
    e.recurring.updateRule(r.id, { amountMinor: 999 });
    expect(e.repos.listOccurrences()[0]!.snapshot.amountMinor).toBe(100_000); // snapshot cũ
    const free = resolveConfig({ ...cfg, featureFlags: { premiumMock: false } });
    const rs = new RecurringService(
      e.repos,
      new LedgerService(e.repos, free, e.clk, newId),
      free,
      e.clk,
      newId,
    );
    for (let i = 0; i < 4; i++) rs.createRule(rule(e, { name: `r${i}` })); // đã có 1 → tổng 5 = giới hạn gói free
    expect(code(() => rs.createRule(rule(e, { name: 'quá' })))).toBe('limit_reached');
    e.ledger.setAccountArchived(e.repos.listAccounts()[0]!.id, true);
    expect(code(() => e.recurring.createRule(rule(e)))).toBe('account_archived');
  });
});
