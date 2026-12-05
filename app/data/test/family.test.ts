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

describe('gia đình mở rộng (c20/c22)', () => {
  const group = () => {
    const x = mk();
    x.as('u1').createGroup('Nhà');
    const inv = x.as('u1').invite('u2@x.vn', 'member');
    x.as('u2').acceptInvite(inv.id);
    return { ...x, inv };
  };
  it('mã lời mời: sinh theo cấu hình, chỉ đúng email dùng được', () => {
    const { as, inv } = (() => {
      const x = mk();
      x.as('u1').createGroup('Nhà');
      return { ...x, inv: x.as('u1').invite('u2@x.vn', 'viewer') };
    })();
    expect(inv.code).toHaveLength(cfg.inviteCodeLength);
    expect(as('u2').inviteByCode(` ${inv.code!.toLowerCase()} `).groupName).toBe('Nhà');
    expect(code(() => as('u3').inviteByCode(inv.code!))).toBe('invalid_input:invite');
    expect(code(() => as('u2').inviteByCode('XXXX'))).toBe('invalid_input:invite');
  });
  it('gửi lại lời mời hết hạn: về trạng thái chờ với hạn mới', () => {
    const x = mk();
    x.as('u1').createGroup('Nhà');
    const inv = x.as('u1').invite('u2@x.vn', 'member');
    x.clk.set('2026-12-20T03:00:00.000Z');
    expect(x.as('u1').view()!.invites[0]!.status).toBe('expired');
    x.as('u1').resendInvite(inv.id);
    const again = x.as('u1').view()!.invites[0]!;
    expect(again.status).toBe('pending');
    expect(again.code).toBe(inv.code);
    expect(code(() => x.as('u2').resendInvite(inv.id))).toBe('invalid_input:group');
  });
  it('view có ngày tham gia và tên hiển thị; tắt quyền xem chặn xem tài khoản chung', () => {
    const { as, clk } = group();
    const v = as('u1').view()!;
    expect(v.members.map((m) => m.name)).toEqual(['u1', 'u2']);
    expect(v.members[1]!.joinedAt).toBe(clk.now().toISOString());
    as('u1').setMemberPermissions('u2', { viewShared: false });
    expect(as('u1').view()!.members[1]!.canViewShared).toBe(false);
    expect(code(() => as('u2').sharedAccountViews())).toBe('permission_denied');
    expect(code(() => as('u2').setMemberPermissions('u1', { viewShared: false }))).toBe(
      'permission_denied',
    );
    expect(code(() => as('u1').setMemberPermissions('u1', { viewShared: false }))).toBe(
      'invalid_input:member',
    );
  });
  it('bị gỡ hoặc nhóm giải tán tạo thông báo một lần; tự rời thì không', () => {
    const { as } = group();
    as('u1').removeMember('u2');
    expect(as('u2').removalNotice()).toEqual({ groupName: 'Nhà', reason: 'removed' });
    as('u2').dismissRemovalNotice();
    expect(as('u2').removalNotice()).toBeNull();
    const g2 = group();
    g2.as('u2').leave();
    expect(g2.as('u2').removalNotice()).toBeNull();
    const g3 = group();
    g3.as('u1').disband();
    expect(g3.as('u2').removalNotice()).toEqual({ groupName: 'Nhà', reason: 'disbanded' });
    expect(g3.as('u1').removalNotice()).toBeNull();
  });
  it('ngân sách chung: chỉ chủ nhóm đặt; hạn mức null khi chưa đặt', () => {
    const { as } = group();
    expect(as('u2').budget('2026-12')).toMatchObject({ limitMinor: null, spentMinor: 0 });
    expect(code(() => as('u2').setBudget(1_000_000))).toBe('permission_denied');
    expect(code(() => as('u1').setBudget(0))).toBe('invalid_input:amount');
    as('u1').setBudget(15_000_000);
    as('u1').setBudget(16_000_000);
    expect(as('u2').budget('2026-12')!.limitMinor).toBe(16_000_000);
  });
  it('mục tiêu chung: chủ nhóm tạo, thành viên đóng góp, người xem không; hủy không xóa cứng', () => {
    const { as, db } = group();
    expect(code(() => as('u2').createGoal('Mua nhà', 500_000_000))).toBe('permission_denied');
    const id = as('u1').createGoal('Mua nhà', 500_000_000);
    as('u1').contribute(id, 70_000_000, '2026-12-01');
    as('u2').contribute(id, 40_000_000, '2026-12-02');
    expect(code(() => as('u2').contribute(id, 0, '2026-12-02'))).toBe('invalid_input:amount');
    expect(code(() => as('u2').contribute(id, 1, '12/2'))).toBe('invalid_input:date');
    const g = as('u2').goalView(id)!;
    expect(g.savedMinor).toBe(110_000_000);
    expect(g.byMember.map((m) => [m.name, m.savedMinor])).toEqual([
      ['u1', 70_000_000],
      ['u2', 40_000_000],
    ]);
    as('u2').voidContribution(g.contributions.find((c) => c.name === 'u2')!.id);
    expect(as('u1').goals()[0]!.savedMinor).toBe(70_000_000);
    expect(db.all('SELECT 1 FROM family_contributions')).toHaveLength(2);
    expect(
      code(() => as('u2').voidContribution(g.contributions.find((c) => c.name === 'u1')!.id)),
    ).toBe('permission_denied');
  });
});

describe('số liệu chung trong nhóm (c20/c22)', () => {
  it('tổng quan, hoạt động, dashboard, ngân sách tính trên tài khoản chia sẻ', () => {
    const { as, ledger } = mk();
    const shared = ledger.createAccount({
      name: 'Quỹ chung',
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
    const food = ledger.createCategory({ name: 'Ăn uống', type: 'expense' });
    const sal = ledger.createCategory({ name: 'Lương', type: 'income' });
    ledger.createTxn({
      type: 'expense',
      accountId: shared.id,
      categoryId: food.id,
      amountMinor: 200,
      date: '2026-12-02',
    });
    ledger.createTxn({
      type: 'income',
      accountId: shared.id,
      categoryId: sal.id,
      amountMinor: 500,
      date: '2026-12-03',
    });
    ledger.createTxn({
      type: 'expense',
      accountId: priv.id,
      categoryId: food.id,
      amountMinor: 30,
      date: '2026-12-03',
    });
    ledger.createTxn({
      type: 'expense',
      accountId: shared.id,
      categoryId: food.id,
      amountMinor: 90,
      date: '2026-11-30',
    });
    as('u1').createGroup('Nhà');
    as('u2').acceptInvite(as('u1').invite('u2@x.vn', 'member').id);
    as('u1').setSharedAccounts([shared.id]);

    const ov = as('u2').sharedOverview();
    expect(ov).toHaveLength(1);
    expect(ov[0]).toMatchObject({
      name: 'Quỹ chung',
      balanceMinor: 1210,
      ownerName: 'u1',
      isMine: false,
      viewers: 2,
    });
    expect(as('u1').sharedOverview()[0]!.isMine).toBe(true);

    const act = as('u2').activity();
    expect(act.map((a) => a.effectMinor)).toEqual([500, -200, -90]);
    expect(JSON.stringify(act)).not.toContain('Riêng');
    expect(as('u2').activity({ userId: 'u2' })).toEqual([]);

    const d = as('u2').dashboard('2026-12')!;
    expect(d).toMatchObject({ balanceMinor: 1210, incomeMinor: 500, expenseMinor: 200 });
    expect(d.byMember).toEqual([
      { userId: 'u1', name: 'u1', expenseMinor: 200 },
      { userId: 'u2', name: 'u2', expenseMinor: 0 },
    ]);
    expect(d.latest!.effectMinor).toBe(500);

    as('u1').setBudget(1000);
    expect(as('u2').budget('2026-12')).toMatchObject({
      limitMinor: 1000,
      spentMinor: 200,
      byCategory: [{ name: 'Ăn uống', spentMinor: 200 }],
    });

    as('u1').setMemberPermissions('u2', { viewShared: false });
    expect(as('u2').sharedOverview()).toEqual([]);
    expect(as('u2').dashboard('2026-12')).toMatchObject({ balanceMinor: 0, expenseMinor: 0 });

    as('u1').setSharedAccounts([]);
    expect(as('u1').sharedOverview()).toEqual([]);
  });
});

describe('gia đình: ghi chung, tỷ giá, ngân sách danh mục, sửa mục tiêu', () => {
  const setupShared = () => {
    const x = mk();
    const acc = x.ledger.createAccount({
      name: 'Quỹ',
      kind: 'bank',
      currency: 'VND',
      openingMinor: 1000,
    });
    const food = x.ledger.createCategory({ name: 'Ăn uống', type: 'expense' });
    const fun = x.ledger.createCategory({ name: 'Vui chơi', type: 'expense' });
    x.as('u1').createGroup('Nhà');
    x.as('u2').acceptInvite(x.as('u1').invite('u2@x.vn', 'member').id);
    x.as('u1').setSharedAccounts([acc.id]);
    return { ...x, acc, food, fun };
  };
  it('thành viên ghi chi vào tài khoản của người khác: giao dịch thuộc chủ, người ghi là thành viên', () => {
    const { as, acc, food, repos } = setupShared();
    expect(
      as('u2')
        .sharedCategories(acc.id)
        .map((c) => c.name),
    ).toContain('Ăn uống');
    as('u2').addSharedTxn(acc.id, {
      type: 'expense',
      categoryId: food.id,
      amountMinor: 300,
      date: '2026-12-03',
      description: 'Chợ',
    });
    const t = repos.listTxns({ accountId: acc.id })[0]!;
    expect(t.userId).toBe('u1');
    expect(t.createdBy).toBe('u2');
    const act = as('u1').activity();
    expect(act[0]).toMatchObject({
      byId: 'u2',
      byName: 'u2',
      ownerName: 'u1',
      effectMinor: -300,
      canEdit: true,
    });
    expect(as('u1').activity({ userId: 'u1' })).toEqual([]);
    expect(as('u1').dashboard('2026-12')!.byMember).toEqual([
      { userId: 'u2', name: 'u2', expenseMinor: 300 },
      { userId: 'u1', name: 'u1', expenseMinor: 0 },
    ]);
  });
  it('người xem và người ngoài nhóm không ghi được; tài khoản không chia sẻ không ghi được', () => {
    const { as, db, acc, food, ledger } = setupShared();
    as('u1').changeRole('u2', 'viewer');
    const put = (u: string, id = acc.id) =>
      as(u).addSharedTxn(id, {
        type: 'expense',
        categoryId: food.id,
        amountMinor: 1,
        date: '2026-12-03',
      });
    expect(code(() => put('u2'))).toBe('permission_denied');
    expect(code(() => put('u3'))).toBe('invalid_input:group');
    const priv = ledger.createAccount({
      name: 'Riêng',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 5,
    });
    as('u1').changeRole('u2', 'member');
    expect(code(() => put('u2', priv.id))).toBe('permission_denied');
    void db;
  });
  it('xóa giao dịch chung: người ghi xóa của mình, người khác không; chủ nhóm xóa được tất cả', () => {
    const { as, acc, food, repos } = setupShared();
    as('u1').invite('u3@x.vn', 'member');
    as('u2').addSharedTxn(acc.id, {
      type: 'expense',
      categoryId: food.id,
      amountMinor: 300,
      date: '2026-12-03',
    });
    as('u1').addSharedTxn(acc.id, {
      type: 'expense',
      categoryId: food.id,
      amountMinor: 50,
      date: '2026-12-03',
    });
    const [mine, theirs] = [
      repos.listTxns({ accountId: acc.id }).find((t) => t.createdBy === 'u1')!,
      repos.listTxns({ accountId: acc.id }).find((t) => t.createdBy === 'u2')!,
    ];
    expect(code(() => as('u2').removeSharedTxn(acc.id, mine.id))).toBe('permission_denied');
    as('u2').removeSharedTxn(acc.id, theirs.id);
    as('u1').removeSharedTxn(acc.id, mine.id);
    expect(repos.listTxns({ accountId: acc.id })).toHaveLength(0);
    expect(code(() => as('u1').removeSharedTxn(acc.id, mine.id))).toBe('invalid_input:txn');
  });
  it('tài khoản ngoại tệ quy về VND theo tỷ giá; thiếu tỷ giá thì ghi chú và không cộng', () => {
    const x = mk();
    const usd = x.ledger.createAccount({
      name: 'USD',
      kind: 'bank',
      currency: 'USD',
      openingMinor: 10000,
    });
    const cat = x.ledger.createCategory({ name: 'Ăn', type: 'expense' });
    x.ledger.createTxn({
      type: 'expense',
      accountId: usd.id,
      categoryId: cat.id,
      amountMinor: 1000,
      date: '2026-12-02',
    });
    x.as('u1').createGroup('Nhà');
    x.as('u1').setSharedAccounts([usd.id]);
    expect(x.as('u1').dashboard('2026-12')).toMatchObject({
      balanceMinor: 0,
      expenseMinor: 0,
      notes: [{ currency: 'USD', reason: 'missing_rate' }],
    });
    x.ledger.setManualRate('USD', '25000');
    const d = x.as('u1').dashboard('2026-12')!;
    expect(d.notes).toEqual([]);
    expect(d.expenseMinor).toBe(250_000);
    expect(d.balanceMinor).toBe(2_250_000);
    expect(x.as('u1').budget('2026-12')!.spentMinor).toBe(250_000);
  });
  it('ngân sách theo danh mục: tổng danh mục không vượt tổng; đặt lại thay thế; bỏ trống giữ nguyên', () => {
    const { as, acc, food } = setupShared();
    as('u2').addSharedTxn(acc.id, {
      type: 'expense',
      categoryId: food.id,
      amountMinor: 300,
      date: '2026-12-03',
    });
    expect(as('u1').budgetCategoryNames()).toEqual(
      ['Ăn uống', 'Vui chơi'].filter((n) => n === 'Ăn uống' || n === 'Vui chơi'),
    );
    expect(
      code(() =>
        as('u1').setBudget(1000, [
          { name: 'Ăn uống', amountMinor: 700 },
          { name: 'Vui chơi', amountMinor: 400 },
        ]),
      ),
    ).toBe('invalid_input:category_sum');
    expect(
      code(() =>
        as('u1').setBudget(1000, [
          { name: 'A', amountMinor: 1 },
          { name: ' a ', amountMinor: 1 },
        ]),
      ),
    ).toBe('invalid_input:category');
    expect(code(() => as('u2').setBudget(1000, []))).toBe('permission_denied');
    as('u1').setBudget(1000, [
      { name: 'Ăn uống', amountMinor: 500 },
      { name: 'Vui chơi', amountMinor: 200 },
    ]);
    expect(as('u2').budget('2026-12')!.byCategory).toEqual([
      { name: 'Ăn uống', spentMinor: 300, limitMinor: 500 },
      { name: 'Vui chơi', spentMinor: 0, limitMinor: 200 },
    ]);
    as('u1').setBudget(2000);
    expect(as('u2').budget('2026-12')!.byCategory).toHaveLength(2);
    as('u1').setBudget(2000, []);
    expect(as('u2').budget('2026-12')!.byCategory).toEqual([{ name: 'Ăn uống', spentMinor: 300 }]);
  });
  it('sửa và xóa mềm mục tiêu chung: chỉ chủ nhóm; đóng góp vẫn còn trong dữ liệu', () => {
    const { as, db } = setupShared();
    const id = as('u1').createGoal('Mua nhà', 500);
    as('u2').contribute(id, 100, '2026-12-01');
    expect(code(() => as('u2').updateGoal(id, { name: 'X' }))).toBe('permission_denied');
    expect(code(() => as('u1').updateGoal(id, { name: ' ' }))).toBe('invalid_input:name');
    as('u1').updateGoal(id, { name: 'Mua căn hộ', targetMinor: 800 });
    expect(as('u2').goals()[0]).toMatchObject({
      name: 'Mua căn hộ',
      targetMinor: 800,
      savedMinor: 100,
    });
    expect(code(() => as('u2').archiveGoal(id))).toBe('permission_denied');
    as('u1').archiveGoal(id);
    expect(as('u2').goals()).toEqual([]);
    expect(code(() => as('u2').contribute(id, 1, '2026-12-02'))).toBe('invalid_input:goal');
    expect(db.all('SELECT 1 FROM family_contributions')).toHaveLength(1);
    expect(db.all('SELECT 1 FROM family_goals')).toHaveLength(1);
  });
});
