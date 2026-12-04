import { describe, expect, it } from 'vitest';
import { defaultConfig } from '@pfm/config';
import { DomainError } from '@pfm/domain';
import { FamilyService } from '../src';
import { cfg, clock, newId, setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (
      (e as DomainError).code +
      ((e as DomainError).message.split(': ')[1]
        ? ':' + (e as DomainError).message.split(': ')[1]
        : '')
    );
  }
  return undefined;
};
const mk = (premiumMock = true) => {
  const s = setup();
  const c = { ...cfg, featureFlags: { ...cfg.featureFlags, premiumMock } };
  const as = (uid: string) => new FamilyService(s.db, uid, c, s.clk, newId);
  for (const u of ['u3', 'u4', 'u5', 'u6'])
    s.db.run(
      'INSERT INTO users (id,email,password_hash,version,created_at,updated_at) VALUES (?,?,?,1,?,?)',
      [u, `${u}@x.vn`, 'x', 'x', 'x'],
    );
  return { ...s, as, c };
};

describe('nhóm gia đình', () => {
  it('tạo nhóm: người tạo là chủ duy nhất; không tạo nhóm thứ hai', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà mình');
    const v = as('u1').view()!;
    expect(v.myRole).toBe('owner');
    expect(v.members.map((m) => m.role)).toEqual(['owner']);
    expect(code(() => as('u1').createGroup('Khác'))).toBe('invalid_input:already_in_group');
    expect(code(() => as('u2').createGroup('  '))).toBe('invalid_input:name');
    expect(as('u2').view()).toBeNull();
  });

  it('mời → nhận: đúng email, thành viên vào nhóm; sai email bị từ chối', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà');
    const inv = as('u1').invite(' U2@X.vn ', 'member');
    expect(inv.email).toBe('u2@x.vn');
    expect(code(() => as('u3').acceptInvite(inv.id))).toBe('permission_denied');
    expect(
      as('u2')
        .myInvites()
        .map((i) => i.groupName),
    ).toEqual(['Nhà']);
    as('u2').acceptInvite(inv.id);
    const v = as('u1').view()!;
    expect(v.members.map((m) => m.userId)).toEqual(['u1', 'u2']);
    expect(v.invites[0]!.status).toBe('accepted');
    expect(code(() => as('u2').acceptInvite(inv.id))).toBe('invalid_input:already_in_group');
  });

  it('chỉ vai trò có quyền mới mời; không mời trùng/đã là thành viên/email sai', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà');
    const i2 = as('u1').invite('u2@x.vn', 'viewer');
    as('u2').acceptInvite(i2.id);
    expect(code(() => as('u2').invite('u3@x.vn', 'member'))).toBe('permission_denied');
    expect(code(() => as('u1').invite('u2@x.vn', 'member'))).toBe('invalid_input:member_exists');
    as('u1').invite('u3@x.vn', 'member');
    expect(code(() => as('u1').invite('u3@x.vn', 'member'))).toBe('invalid_input:invite_exists');
    expect(code(() => as('u1').invite('khong-hop-le', 'member'))).toBe('invalid_input:email');
  });

  it('lời mời hết hạn theo cấu hình; không nhận được', () => {
    const { as, clk } = mk();
    as('u1').createGroup('Nhà');
    const inv = as('u1').invite('u2@x.vn', 'member');
    clk.set('2026-12-12T03:00:00.000Z'); // quá 7 ngày
    expect(as('u2').myInvites()[0]!.status).toBe('expired');
    expect(code(() => as('u2').acceptInvite(inv.id))).toBe('invalid_input:invite');
    expect(as('u1').view()!.invites[0]!.status).toBe('expired');
  });

  it('giới hạn thành viên theo gói tính cả lời mời đang chờ (Free = 3)', () => {
    const { as } = mk(false);
    as('u1').createGroup('Nhà');
    as('u1').invite('u2@x.vn', 'member');
    as('u1').invite('u3@x.vn', 'member');
    expect(code(() => as('u1').invite('u4@x.vn', 'member'))).toBe('limit_reached');
    const { as: asP } = mk(true);
    asP('u1').createGroup('Nhà');
    for (const u of ['u2', 'u3', 'u4', 'u5']) asP('u1').invite(`${u}@x.vn`, 'member');
    expect(asP('u1').view()!.invites).toHaveLength(4); // 1 + 4 <= 6
  });

  it('từ chối, thu hồi lời mời', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà');
    const a = as('u1').invite('u2@x.vn', 'member');
    as('u2').declineInvite(a.id);
    expect(as('u1').view()!.invites[0]!.status).toBe('declined');
    const b = as('u1').invite('u3@x.vn', 'member');
    as('u1').revokeInvite(b.id);
    expect(code(() => as('u1').revokeInvite(b.id))).toBe('invalid_input:invite');
    expect(as('u3').myInvites()).toHaveLength(0);
  });

  it('đổi vai trò, gỡ, rời; chủ không rời/không bị gỡ', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà');
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'member').id);
    as('u3').acceptInvite(as('u1').invite('u3@x.vn', 'member').id);
    as('u1').changeRole('u2', 'viewer');
    expect(
      as('u1')
        .view()!
        .members.find((m) => m.userId === 'u2')!.role,
    ).toBe('viewer');
    expect(code(() => as('u2').changeRole('u3', 'viewer'))).toBe('permission_denied');
    expect(code(() => as('u1').changeRole('u1', 'member'))).toBe('invalid_input:member');
    expect(code(() => as('u1').removeMember('u1'))).toBe('invalid_input:member');
    expect(code(() => as('u1').leave())).toBe('permission_denied');
    as('u3').leave();
    as('u1').removeMember('u2');
    expect(as('u1').view()!.members).toHaveLength(1);
    expect(as('u2').view()).toBeNull();
    // người đã rời có thể tạo/nhận nhóm khác
    as('u2').createGroup('Nhóm riêng');
  });

  it('chuyển quyền: luôn đúng một chủ; chủ cũ thành thành viên', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà');
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'member').id);
    expect(code(() => as('u2').transferOwnership('u1'))).toBe('permission_denied');
    expect(code(() => as('u1').transferOwnership('u1'))).toBe('invalid_input:member');
    expect(code(() => as('u1').transferOwnership('u9'))).toBe('invalid_input:member');
    as('u1').transferOwnership('u2');
    const v = as('u1').view()!;
    expect(v.members.filter((m) => m.role === 'owner').map((m) => m.userId)).toEqual(['u2']);
    expect(v.myRole).toBe('member');
    expect(v.group.ownerId).toBe('u2');
  });

  it('chia sẻ tài khoản: chỉ chủ tài khoản, người xem không chia sẻ; dừng chia sẻ; thấy tài khoản người khác', () => {
    const { as, ledger, db, clk } = mk();
    const a1 = ledger.createAccount({
      name: 'Chung',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 0,
    });
    as('u1').createGroup('Nhà');
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'viewer').id);
    expect(code(() => as('u2').setAccountShared(a1.id, true))).toBe('permission_denied');
    as('u1').setAccountShared(a1.id, true);
    as('u1').setAccountShared(a1.id, true); // lặp lại không lỗi, không nhân đôi
    expect(db.all('SELECT 1 FROM family_shared_accounts').length).toBe(1);
    expect(
      as('u1')
        .view()!
        .sharedAccounts.map((s) => s.name),
    ).toEqual(['Chung']);
    expect(as('u2').visibleAccounts()).toEqual([a1.id]);
    expect(as('u3').visibleAccounts()).toEqual([]);
    expect(code(() => as('u2').setAccountShared(a1.id, false))).toBe('permission_denied');
    as('u1').setAccountShared(a1.id, false);
    expect(as('u2').visibleAccounts()).toEqual([]);
    expect(code(() => as('u1').setAccountShared('khong-co', true))).toBe('account_missing');
    void clk;
  });

  it('rời nhóm dừng chia sẻ tài khoản của người đó; giải tán đóng nhóm, dữ liệu cá nhân còn', () => {
    const { as, ledger, db } = mk();
    const a1 = ledger.createAccount({ name: 'Ví', kind: 'cash', currency: 'VND', openingMinor: 5 });
    as('u1').createGroup('Nhà');
    as('u1').setAccountShared(a1.id, true);
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'member').id);
    expect(code(() => as('u2').disband())).toBe('permission_denied');
    as('u1').disband();
    expect(as('u1').view()).toBeNull();
    expect(as('u2').view()).toBeNull();
    expect(db.all('SELECT 1 FROM family_shared_accounts WHERE unshared_at IS NULL')).toHaveLength(
      0,
    );
    expect(db.all('SELECT 1 FROM accounts WHERE id=?', [a1.id])).toHaveLength(1);
    expect(as('u1').visibleAccounts()).toEqual([a1.id]);
    as('u1').createGroup('Nhóm mới'); // sau giải tán có thể tạo lại
  });

  it('cấu hình quyền tùy chỉnh được áp dụng (không hard-code)', () => {
    const s = setup();
    const c = {
      ...cfg,
      rolePermissions: {
        ...defaultConfig.rolePermissions,
        member: [...defaultConfig.rolePermissions.member, 'invite_member' as const],
      },
    };
    const svc = (uid: string) => new FamilyService(s.db, uid, c, clock(), newId);
    svc('u1').createGroup('Nhà');
    svc('u2').acceptInvite(svc('u1').invite('u2@x.vn', 'member').id);
    expect(svc('u2').invite('u3@x.vn', 'viewer').email).toBe('u3@x.vn');
  });
});

describe('xem tài khoản chia sẻ (chỉ đọc)', () => {
  it('thành viên thấy số dư và hoạt động gần đây của tài khoản được chia sẻ, không thấy tài khoản khác', () => {
    const { as, ledger, db } = mk();
    const shared = ledger.createAccount({
      name: 'Chung',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 1000,
    });
    const priv = ledger.createAccount({
      name: 'Riêng',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 50,
    });
    const cat = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    ledger.createTxn({
      type: 'expense',
      accountId: shared.id,
      categoryId: cat.id,
      amountMinor: 200,
      date: '2026-12-02',
      description: 'Chợ',
    });
    ledger.createTxn({
      type: 'transfer',
      fromAccountId: shared.id,
      toAccountId: priv.id,
      amountMinor: 100,
      date: '2026-12-03',
    });
    as('u1').createGroup('Nhà');
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'viewer').id);
    as('u1').setAccountShared(shared.id, true);
    expect(as('u1').sharedAccountViews()).toEqual([]); // của chính mình không nằm trong danh sách "người khác"
    const v = as('u2').sharedAccountViews();
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ name: 'Chung', balanceMinor: 700, ownerEmail: 'u1@x.vn' });
    expect(v[0]!.recent.map((r) => r.effectMinor)).toEqual([-100, -200]);
    expect(JSON.stringify(v)).not.toContain('Riêng');
    expect(as('u3').sharedAccountViews()).toEqual([]); // người ngoài nhóm
    as('u1').setAccountShared(shared.id, false);
    expect(as('u2').sharedAccountViews()).toEqual([]);
    void db;
  });
  it('cấu hình có thể thu hồi quyền xem của vai trò', () => {
    const s = setup();
    const c = {
      ...cfg,
      rolePermissions: { ...defaultConfig.rolePermissions, viewer: [] as never[] },
    };
    const svc = (u: string) => new FamilyService(s.db, u, c, s.clk, newId);
    svc('u1').createGroup('Nhà');
    svc('u2').acceptInvite(svc('u1').invite('u2@x.vn', 'viewer').id);
    expect(code(() => svc('u2').sharedAccountViews())).toBe('permission_denied');
  });

  it('tài khoản đã xóa mềm không còn hiện trong danh sách chia sẻ của nhóm', () => {
    const { as, ledger, db } = mk();
    const a1 = ledger.createAccount({
      name: 'Chung',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 0,
    });
    as('u1').createGroup('Nhà');
    as('u1').setAccountShared(a1.id, true);
    expect(as('u1').view()!.sharedAccounts).toHaveLength(1);
    db.run('UPDATE accounts SET deleted_at=? WHERE id=?', ['2026-12-04T00:00:00.000Z', a1.id]);
    expect(as('u1').view()!.sharedAccounts).toHaveLength(0);
  });
  it('rời nhóm rồi vào lại được; vai trò lấy theo lời mời mới', () => {
    const { as } = mk();
    as('u1').createGroup('Nhà');
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'member').id);
    as('u2').leave();
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'viewer').id);
    expect(
      as('u1')
        .view()!
        .members.find((m) => m.userId === 'u2')!.role,
    ).toBe('viewer');
  });
});
