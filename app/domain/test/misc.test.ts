import { describe, expect, it } from 'vitest';
import { resolveConfig } from '@pfm/config';
import { pendingKeys, t } from '@pfm/i18n';
import {
  acceptInvite,
  assertCan,
  assertSingleOwner,
  can,
  canEditTxn,
  createInvite,
  declineInvite,
  effectiveStatus,
  estimateSchedule,
  payoffPlan,
  uuidv7,
  visibleAccountIds,
} from '../src';
import { cfg, exp } from './fixtures';

const t0 = new Date('2026-12-04T00:00:00Z');

describe('gia đình', () => {
  it('quyền theo vai trò lấy từ cấu hình (FAM-BR-003) và có thể ghi đè', () => {
    expect(can('viewer', 'create_txn', cfg)).toBe(false);
    expect(can('member', 'create_txn', cfg)).toBe(true);
    expect(() => assertCan('viewer', 'create_txn', cfg)).toThrow();
    const c2 = resolveConfig({
      rolePermissions: { ...cfg.rolePermissions, viewer: ['create_txn'] },
    });
    expect(can('viewer', 'create_txn', c2)).toBe(true);
  });
  it('thành viên chỉ sửa giao dịch của mình; chủ nhóm sửa tất cả (FAM-BR-006)', () => {
    const own = { ...exp('e', 'A', 1, '2026-12-01'), createdBy: 'm1' };
    expect(canEditTxn('member', 'm1', own, cfg)).toBe(true);
    expect(canEditTxn('member', 'm2', own, cfg)).toBe(false);
    expect(canEditTxn('owner', 'o', own, cfg)).toBe(true);
    expect(canEditTxn('viewer', 'm1', own, cfg)).toBe(false);
  });
  it('lời mời hết hạn sau số ngày cấu hình; đã dùng không dùng lại (FAM-BR-002)', () => {
    const inv = createInvite('i', 'g', 'a@b.vn', 'member', t0, cfg);
    expect(effectiveStatus(inv, new Date('2026-12-10T00:00:00Z'))).toBe('pending');
    expect(effectiveStatus(inv, new Date('2026-12-12T00:00:00Z'))).toBe('expired');
    const acc1 = acceptInvite(inv, [{ userId: 'o', role: 'owner' }], 'free', t0, cfg);
    expect(acc1.status).toBe('accepted');
    expect(() => acceptInvite(acc1, [], 'free', t0, cfg)).toThrow();
    expect(declineInvite(inv, t0).status).toBe('declined');
  });
  it('giới hạn số thành viên theo gói là cấu hình (FAM-BR-011)', () => {
    const inv = createInvite('i', 'g', 'a@b.vn', 'member', t0, cfg);
    const full = Array.from({ length: cfg.plans.free.maxFamilyMembers }, (_, k) => ({
      userId: `u${k}`,
      role: 'member' as const,
    }));
    expect(() => acceptInvite(inv, full, 'free', t0, cfg)).toThrow();
    expect(() => acceptInvite(inv, full, 'premium', t0, cfg)).not.toThrow();
  });
  it('đúng một Chủ nhóm; chỉ tài khoản được chia sẻ mới hiển thị thêm', () => {
    expect(() =>
      assertSingleOwner([
        { userId: 'a', role: 'owner' },
        { userId: 'b', role: 'owner' },
      ]),
    ).toThrow();
    expect(() =>
      assertSingleOwner([
        { userId: 'a', role: 'owner' },
        { userId: 'b', role: 'member' },
      ]),
    ).not.toThrow();
    expect(visibleAccountIds(['a1'], ['s1', 'a1'])).toEqual(['a1', 's1']);
  });
});

describe('lịch trả nợ', () => {
  it('niên kim: tổng gốc bằng dư nợ, lãi giảm dần, kỳ cuối về 0 (LIA-BR-015)', () => {
    const rows = estimateSchedule(12_000_000, 12, 12);
    expect(rows).toHaveLength(12);
    expect(rows.reduce((s, r) => s + r.principalMinor, 0)).toBe(12_000_000);
    expect(rows.at(-1)?.balanceAfterMinor).toBe(0);
    expect(rows[0]!.interestMinor).toBe(120_000);
    expect(rows[11]!.interestMinor).toBeLessThan(rows[0]!.interestMinor);
  });
  it('gốc đều và lãi suất 0', () => {
    const r = estimateSchedule(1_200, 0, 12, 'equal_principal');
    expect(r.every((x) => x.principalMinor === 100 && x.interestMinor === 0)).toBe(true);
  });
  it('tất toán: số kỳ và tổng lãi; null nếu khoản trả không bù lãi (LIA-BR-016)', () => {
    expect(payoffPlan(12_000_000, 12, 1_000_000)?.months).toBe(13);
    expect(payoffPlan(12_000_000, 12, 100_000)).toBeNull();
    expect(payoffPlan(1_000, 0, 500)).toEqual({ months: 2, totalInterestMinor: 0 });
  });
});

describe('tiện ích', () => {
  it('uuid v7: đúng định dạng, phiên bản 7, sắp xếp theo thời gian', () => {
    const rand = (n: number) => new Uint8Array(n).fill(7);
    const a = uuidv7(1_700_000_000_000, rand);
    const b = uuidv7(1_700_000_000_001, rand);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
  });
  it('i18n: có chuỗi cho lỗi; danh sách chuỗi chờ duyệt truy vấn được (đã duyệt hết ngày 04/12/2026)', () => {
    expect(t('error.amount_zero')).toBe('Số tiền phải lớn hơn 0');
    expect(Array.isArray(pendingKeys())).toBe(true); // chuỗi AI viết mới phải đặt pending: true cho tới khi được duyệt
  });
});

import { splitDebtPayment as _split } from '../src';
describe('splitDebtPayment (LIA-13)', () => {
  it('tách gốc/lãi; không lãi suất → toàn gốc; không vượt dư nợ; lãi không nuốt hết gốc', () => {
    expect(_split(12_000_000, 12, 1_120_000)).toEqual({
      principalMinor: 1_000_000,
      interestMinor: 120_000,
    });
    expect(_split(12_000_000, undefined, 500_000)).toEqual({
      principalMinor: 500_000,
      interestMinor: 0,
    });
    expect(_split(100, 0, 500)).toEqual({ principalMinor: 100, interestMinor: 0 });
    expect(_split(12_000_000, 12, 100_000)).toEqual({ principalMinor: 1, interestMinor: 99_999 });
    expect(_split(0, 12, 100)).toEqual({ principalMinor: 0, interestMinor: 0 });
  });
});
