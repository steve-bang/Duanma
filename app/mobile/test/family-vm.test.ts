import { describe, expect, it } from 'vitest';
import { inviteDaysLeft, memberInitial, memberName, transferCandidates } from '../src/logic/familyVm';

describe('familyVm (c20/c22)', () => {
  it('tên và chữ cái đại diện lấy từ email', () => {
    expect(memberName('lan@example.com')).toBe('lan');
    expect(memberInitial('lan@example.com')).toBe('L');
  });
  it('số ngày còn lại của lời mời: làm tròn lên, không âm', () => {
    const now = Date.parse('2026-12-05T00:00:00Z');
    expect(inviteDaysLeft('2026-12-10T00:00:00Z', now)).toBe(5);
    expect(inviteDaysLeft('2026-12-05T01:00:00Z', now)).toBe(1);
    expect(inviteDaysLeft('2026-12-01T00:00:00Z', now)).toBe(0);
  });
  it('ứng viên chuyển quyền: không gồm mình và Chủ nhóm', () => {
    const ms = [
      { userId: 'a', role: 'owner' },
      { userId: 'b', role: 'member' },
      { userId: 'c', role: 'viewer' },
    ];
    expect(transferCandidates(ms, 'a').map((m) => m.userId)).toEqual(['b', 'c']);
    expect(transferCandidates(ms, 'b').map((m) => m.userId)).toEqual(['c']);
  });
});
