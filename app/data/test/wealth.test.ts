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
    expect(code(() => e.w.createLiability({ ...ok, earlyFeePct: 120 }))).toBe('invalid_input');
    expect(e.w.createLiability({ ...ok, earlyFeePct: 2 }).earlyFeePct).toBe(2);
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
  it('phí tất toán sớm và kế hoạch trả thêm: lưu, đọc lại, kiểm tra hợp lệ, xóa được', () => {
    const e = env();
    const l = e.w.createLiability({
      name: 'x',
      type: 'consumer_loan',
      outstandingMinor: 1000,
      currency: 'VND',
    });
    e.w.editLiability(l.id, { earlyFeePct: 2, payoffExtraMinor: 500 });
    const got = new Repos(e.db, e.w['repos'].userId).getLiability(l.id);
    expect(got?.earlyFeePct).toBe(2);
    expect(got?.payoffExtraMinor).toBe(500);
    expect(code(() => e.w.editLiability(l.id, { earlyFeePct: 101 }))).toBe('invalid_input');
    expect(code(() => e.w.editLiability(l.id, { payoffExtraMinor: 0 }))).toBe('invalid_input');
    expect(
      e.w.editLiability(l.id, { earlyFeePct: undefined, payoffExtraMinor: undefined })
        .payoffExtraMinor,
    ).toBeUndefined();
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

describe('hủy bản ghi lịch sử', () => {
  it('hủy định giá lại: giá trị hiện tại tính lại; không hủy bản đầu; không hủy hai lần; giữ bản ghi', () => {
    const e = env();
    const a = e.w.createAsset({ name: 'Xe', type: 'vehicle', valueMinor: 500, currency: 'VND' });
    e.w.revalue(a.id, 450, '2026-12-04');
    e.w.revalue(a.id, 400, '2026-12-04');
    const [init, v1, v2] = e.repos.listAssetValuations(a.id);
    expect(code(() => e.w.voidValuation(init!.id!))).toBe('invalid_input');
    // hủy bản KHÔNG mới nhất: giá trị hiện tại giữ nguyên
    expect(e.w.voidValuation(v1!.id!).valueMinor).toBe(400);
    // hủy bản mới nhất: quay về bản còn hiệu lực trước đó (ban đầu)
    expect(e.w.voidValuation(v2!.id!).valueMinor).toBe(500);
    expect(nw(e).otherAssetsMinor).toBe(500);
    expect(code(() => e.w.voidValuation(v2!.id!))).toBe('invalid_input');
    expect(e.repos.listAssetValuations(a.id)).toHaveLength(1);
    expect(e.repos.listAssetValuations(a.id, true)).toHaveLength(3);
  });
  it('hoàn tác cập nhật dư nợ: chỉ bản mới nhất loại cập nhật; quay lại dư nợ và trạng thái trước', () => {
    const e = env();
    const l = e.w.createLiability({
      name: 'Vay',
      type: 'consumer_loan',
      outstandingMinor: 1000,
      currency: 'VND',
    });
    e.w.adjustOutstanding(l.id, 800, 'Sao kê T11');
    e.w.adjustOutstanding(l.id, 0, 'Tất toán sớm');
    expect(e.repos.listLiabilities()[0]!.status).toBe('settled');
    const [, c1, c2] = e.repos.listLiabilityChanges(l.id);
    expect(code(() => e.w.undoLiabilityAdjustment(c1!.id!))).toBe('invalid_input'); // không phải mới nhất
    const back = e.w.undoLiabilityAdjustment(c2!.id!);
    expect(back).toMatchObject({ outstandingMinor: 800, status: 'active' });
    expect(nw(e).liabilitiesMinor).toBe(800);
    expect(e.w.undoLiabilityAdjustment(c1!.id!).outstandingMinor).toBe(1000);
    const init = e.repos.listLiabilityChanges(l.id)[0]!;
    expect(code(() => e.w.undoLiabilityAdjustment(init.id!))).toBe('invalid_input'); // bản đầu không hoàn tác
  });
});

describe('xóa/khôi phục giao dịch trả nợ đồng bộ dư nợ', () => {
  const mk = () => {
    const s = setup();
    const w = new WealthService(s.repos, cfg, s.clk, newId);
    const acc = s.ledger.createAccount({
      name: 'TK',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 10_000,
    });
    const l = w.createLiability({
      name: 'Vay',
      type: 'consumer_loan',
      outstandingMinor: 1000,
      currency: 'VND',
    });
    return { ...s, w, acc, l };
  };
  const repayTxn = (s: ReturnType<typeof mk>) =>
    s.repos.listTxns().find((t) => t.type === 'debt_repayment')!;
  it('xóa → cộng lại dư nợ, mở lại khoản đã tất toán; khôi phục → trừ lại; lịch sử không hoàn tác riêng được', () => {
    const s = mk();
    s.ledger.repayDebt(s.l.id, s.acc.id, 1000); // tất toán
    expect(s.repos.listLiabilities()[0]).toMatchObject({ outstandingMinor: 0, status: 'settled' });
    const t = repayTxn(s);
    s.ledger.deleteTxn(t.id, t.version);
    expect(s.repos.listLiabilities()[0]).toMatchObject({
      outstandingMinor: 1000,
      status: 'active',
    });
    expect(s.ledger.balances().get(s.acc.id)).toBe(10_000);
    const last = s.repos.listLiabilityChanges(s.l.id).at(-1)!;
    expect(last).toMatchObject({ kind: 'reversal', reason: 'txn_deleted' });
    expect(code(() => s.w.undoLiabilityAdjustment(last.id!))).toBe('invalid_input');
    s.ledger.restoreTxn(t.id);
    expect(s.repos.listLiabilities()[0]).toMatchObject({ outstandingMinor: 0, status: 'settled' });
    expect(s.repos.listLiabilityChanges(s.l.id).at(-1)).toMatchObject({
      kind: 'repayment',
      reason: 'txn_restored',
    });
  });
  it('khôi phục bị chặn nếu dư nợ hiện tại nhỏ hơn khoản trả; không đổi gì khi lỗi', () => {
    const s = mk();
    s.ledger.repayDebt(s.l.id, s.acc.id, 600);
    const t = repayTxn(s);
    s.ledger.deleteTxn(t.id, t.version); // dư nợ 1000
    s.w.adjustOutstanding(s.l.id, 300, 'Sao kê'); // giảm còn 300 < 600
    expect(code(() => s.ledger.restoreTxn(t.id))).toBe('repayment_exceeds_debt');
    expect(s.repos.listLiabilities()[0]!.outstandingMinor).toBe(300);
    expect(s.repos.getTxn(t.id)!.deletedAt).not.toBeNull(); // giao dịch vẫn ở trạng thái đã xóa (giao dịch DB hoàn tác)
  });
  it('xóa giao dịch chi thường không đụng tới khoản nợ', () => {
    const s = mk();
    const cat = s.ledger.createCategory({ name: 'Chi', type: 'expense' });
    const e = s.ledger.createTxn({
      type: 'expense',
      accountId: s.acc.id,
      categoryId: cat.id,
      amountMinor: 5,
      date: '2026-12-04',
    });
    s.ledger.deleteTxn(e.id, e.version);
    expect(s.repos.listLiabilityChanges(s.l.id)).toHaveLength(1);
  });
});

describe('D-09 cảnh báo khi xóa làm số dư âm; D-10 danh mục mặc định', () => {
  it('negativeAfterDelete báo tài khoản không cho âm; xóa vẫn được khi người dùng đồng ý', () => {
    const s = setup();
    const acc = s.ledger.createAccount({
      name: 'TK',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 0,
    });
    const inc = s.ledger.createCategory({ name: 'Thu', type: 'income' });
    const exp = s.ledger.createCategory({ name: 'Chi', type: 'expense' });
    const i = s.ledger.createTxn({
      type: 'income',
      accountId: acc.id,
      categoryId: inc.id,
      amountMinor: 100,
      date: '2026-12-04',
    });
    s.ledger.createTxn({
      type: 'expense',
      accountId: acc.id,
      categoryId: exp.id,
      amountMinor: 80,
      date: '2026-12-04',
    });
    expect(s.ledger.negativeAfterDelete(i.id)).toEqual([acc.id]);
    s.ledger.deleteTxn(i.id, i.version);
    expect(s.ledger.balances().get(acc.id)).toBe(-80);
  });
  it('không cảnh báo khi tài khoản cho phép âm hoặc vẫn không âm', () => {
    const s = setup();
    const acc = s.ledger.createAccount({
      name: 'TK',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 500,
    });
    const inc = s.ledger.createCategory({ name: 'Thu', type: 'income' });
    const i = s.ledger.createTxn({
      type: 'income',
      accountId: acc.id,
      categoryId: inc.id,
      amountMinor: 100,
      date: '2026-12-04',
    });
    expect(s.ledger.negativeAfterDelete(i.id)).toEqual([]);
  });
  it('seedDefaultCategories chỉ nạp một lần, bỏ tên rỗng, đánh dấu mặc định', () => {
    const s = setup();
    const items = [
      { name: 'Ăn uống', type: 'expense' as const },
      { name: 'Lương', type: 'income' as const },
      { name: ' ', type: 'income' as const },
    ];
    expect(s.ledger.seedDefaultCategories(items)).toBe(2);
    expect(s.ledger.seedDefaultCategories(items)).toBe(0);
    expect(s.repos.listCategories().every((c) => c.isDefault)).toBe(true);
  });
});
