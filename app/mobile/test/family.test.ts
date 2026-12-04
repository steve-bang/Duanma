import { describe, expect, it } from 'vitest';
import { defaultConfig as cfg } from '@pfm/config';
import { familyActions, slotsLeft } from '../src/logic/familyVm';

describe('quyền hành động trong nhóm', () => {
  it('chủ nhóm: mời/quản lý/chuyển/giải tán được, không rời', () => {
    const a = familyActions('owner', 2, cfg);
    expect(a.invite.enabled && a.manageMembers.enabled && a.transferOwnership.enabled && a.disband.enabled).toBe(true);
    expect(a.leave).toEqual({ enabled: false, reason: 'family.reason.owner_cannot_leave' });
  });
  it('thành viên và người xem: disabled kèm lý do, được rời nhóm', () => {
    for (const r of ['member', 'viewer'] as const) {
      const a = familyActions(r, 5, cfg);
      expect(a.invite).toEqual({ enabled: false, reason: 'family.reason.no_permission' });
      expect(a.manageMembers.enabled).toBe(false);
      expect(a.disband.reason).toBe('family.reason.owner_only');
      expect(a.leave.enabled).toBe(true);
    }
  });
  it('hết chỗ theo gói: chặn mời kèm lý do giới hạn', () => {
    expect(familyActions('owner', 0, cfg).invite).toEqual({ enabled: false, reason: 'family.reason.limit' });
  });
  it('số chỗ còn lại theo gói', () => {
    expect(slotsLeft(cfg, 2, 1)).toBe(3); // premium mock: 6 - 2 - 1
    const free = { ...cfg, featureFlags: { ...cfg.featureFlags, premiumMock: false } };
    expect(slotsLeft(free, 2, 1)).toBe(0);
  });
});
