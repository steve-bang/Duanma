import { describe, expect, it } from 'vitest';
import { cfg } from '../../data/test/helpers';
import { assetListRows, liabilityListRows, wealthTypeLook, type WealthVm } from '../src/logic/wealthVm';
import { validateAssetEdit, validateLiabilityEdit, validateLiabilityForm } from '../src/logic/wealthForm';

const w = {
  nw: {},
  assets: {
    owned: [{ id: 'a1', name: 'Căn hộ', type: 'real_estate', valueMinor: 2_450_000_000, currency: 'VND', owned: true }],
    archived: [{ id: 'a2', name: 'Xe cũ', type: 'zzz', valueMinor: 1, currency: 'VND', owned: false }],
  },
  liabilities: {
    active: [{ liability: { id: 'l1', name: 'Vay xe', type: 'car_loan', outstandingMinor: 236_000_000, currency: 'VND' }, paidPct: 29 }],
    archived: [{ liability: { id: 'l2', name: 'Thẻ', type: 'credit_card', outstandingMinor: 8_400_000, currency: 'VND' }, paidPct: 0 }],
    settled: [{ liability: { id: 'l3', name: 'Cũ', type: 'other', outstandingMinor: 0, currency: 'VND' }, paidPct: 100 }],
  },
} as unknown as WealthVm;

describe('danh sách tài sản/khoản nợ (c08/c09)', () => {
  it('kiểu theo loại từ cấu hình; loại lạ dùng biểu tượng dự phòng', () => {
    expect(wealthTypeLook('asset', 'vehicle', cfg)).toEqual(cfg.wealthTypeStyle.asset.vehicle);
    expect(wealthTypeLook('liability', 'zzz', cfg).icon).toBe(cfg.categoryStyle.fallbackIcon);
  });
  it('tài sản: đang sở hữu trước, đã lưu trữ sau; nhãn loại, mã lạ hiện nguyên mã', () => {
    const rows = assetListRows(w, cfg);
    expect(rows.map((r) => [r.name, r.owned, r.typeLabel])).toEqual([
      ['Căn hộ', true, 'Bất động sản'],
      ['Xe cũ', false, 'zzz'],
    ]);
    expect(rows[0]!.look.icon).toBe('house');
  });
  it('khoản nợ: nhóm đang nợ → lưu trữ → tất toán; "Còn N%" = 100 − đã trả', () => {
    const rows = liabilityListRows(w, cfg);
    expect(rows.map((r) => [r.name, r.group, r.remainingPct])).toEqual([
      ['Vay xe', 'active', 71],
      ['Thẻ', 'archived', 100],
      ['Cũ', 'settled', 0],
    ]);
  });
  it('sửa tài sản: tên bắt buộc, ngày tùy chọn đúng định dạng', () => {
    expect(validateAssetEdit({ name: ' ', type: 'gold', dateText: '' })).toEqual({ ok: false, errors: { name: 'error.name_required' } });
    expect(validateAssetEdit({ name: 'Vàng', type: 'gold', dateText: '15/03/2024' })).toEqual({ ok: true, patch: { name: 'Vàng', type: 'gold', acquiredOn: '2024-03-15' } });
    expect(validateAssetEdit({ name: 'Vàng', type: 'gold', dateText: '99/9/2024' })).toMatchObject({ ok: false, errors: { date: 'error.date_invalid' } });
  });
  it('sửa khoản nợ: lãi suất/hạn tùy chọn; để trống thì xóa', () => {
    expect(validateLiabilityEdit({ name: 'Vay', type: 'car_loan', rateText: '9,5', dueText: '' })).toEqual({ ok: true, patch: { name: 'Vay', type: 'car_loan', annualRatePct: 9.5, dueDate: undefined } });
    expect(validateLiabilityEdit({ name: 'Vay', type: 'car_loan', rateText: '', dueText: '', feeText: '1,5' })).toMatchObject({ ok: true, patch: { earlyFeePct: 1.5 } });
    expect(validateLiabilityEdit({ name: 'Vay', type: 'car_loan', rateText: '', dueText: '', feeText: '101' })).toMatchObject({ ok: false, errors: { fee: 'error.rate_invalid' } });
    expect(validateLiabilityForm({ name: 'Vay', type: 'car_loan', outstandingText: '1.000.000', currency: 'VND', rateText: '', dueText: '', feeText: '2' }, cfg)).toMatchObject({ ok: true, input: { earlyFeePct: 2 } });
    expect(validateLiabilityForm({ name: 'Vay', type: 'car_loan', outstandingText: '1.000.000', currency: 'VND', rateText: '', dueText: '', feeText: 'x' }, cfg)).toMatchObject({ ok: false, errors: { fee: 'error.rate_invalid' } });
    expect(validateLiabilityEdit({ name: 'Vay', type: 'car_loan', rateText: 'x', dueText: '' })).toMatchObject({ ok: false, errors: { rate: 'error.rate_invalid' } });
    expect(validateLiabilityEdit({ name: '', type: 'car_loan', rateText: '', dueText: '' })).toMatchObject({ ok: false, errors: { name: 'error.name_required' } });
  });
});
