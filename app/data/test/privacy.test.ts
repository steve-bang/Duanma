import { describe, expect, it } from 'vitest';
import { AuthService, FamilyService, exportUserData, pbkdf2Hasher } from '../src';
import { cfg, memoryDriver, newId, setup, clock } from './helpers';
import { migrate } from '../src';

describe('xuất dữ liệu', () => {
  it('gồm dữ liệu của chính người dùng (kể cả đã xóa mềm), không có mật khẩu, không lẫn người khác', async () => {
    const { ledger, repos, db, clk } = setup();
    const a = ledger.createAccount({
      name: 'Ví',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 1000,
    });
    const c = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    const t = ledger.createTxn({
      type: 'expense',
      accountId: a.id,
      categoryId: c.id,
      amountMinor: 10,
      date: '2026-12-01',
    });
    ledger.deleteTxn(t.id, t.version);
    const other = setup('u9'); // người dùng khác trong DB riêng
    other.ledger.createAccount({
      name: 'Của người khác',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 1,
    });
    const x = exportUserData(repos, clk.now().toISOString());
    const json = JSON.stringify(x);
    expect((x.accounts as unknown[]).length).toBe(1);
    expect((x.transactions as { deletedAt: string | null }[])[0]!.deletedAt).not.toBeNull();
    expect(json).not.toMatch(/password|Của người khác/);
    expect(x.schema).toBe(1);
    const { PlanService } = await import('../src');
    const plan = new PlanService(repos, cfg, clk, newId);
    const g = plan.createGoal({ name: 'M', targetMinor: 100 });
    plan.contribute(g.id, 10);
    plan.voidContribution(repos.listContributions()[0]!.id!);
    const y = exportUserData(repos, clk.now().toISOString());
    expect((y.goalContributions as { voidedAt: string | null }[])[0]!.voidedAt).not.toBeNull();
    void db;
  });
});

describe('xóa tài khoản', () => {
  const env = async () => {
    const db = memoryDriver();
    migrate(db);
    const auth = new AuthService(
      db,
      cfg,
      pbkdf2Hasher(cfg.passwordHashIterations),
      newId,
      () => '2026-12-04T00:00:00.000Z',
    );
    const u1 = await auth.register('a@x.vn', 'matkhau123');
    const u2 = await auth.register('b@x.vn', 'matkhau123');
    const fam = (u: string) => new FamilyService(db, u, cfg, clock(), newId);
    return { db, auth, u1, u2, fam };
  };
  it('sai mật khẩu bị từ chối; đúng thì không đăng nhập lại được nhưng dữ liệu còn', async () => {
    const { db, auth, u1 } = await env();
    await expect(auth.deleteAccount(u1, 'sai-mat-khau1')).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await auth.deleteAccount(u1, 'matkhau123');
    await expect(auth.login('a@x.vn', 'matkhau123')).rejects.toBeDefined();
    expect(db.all('SELECT 1 FROM users WHERE id=?', [u1])).toHaveLength(1);
    expect(db.all<{ email: string }>('SELECT email FROM users WHERE id=?', [u1])[0]!.email).toMatch(
      /^deleted\+/,
    );
    await expect(auth.register('a@x.vn', 'matkhau123')).resolves.toBeTruthy(); // email được giải phóng
  });
  it('chủ nhóm còn thành viên khác phải chuyển quyền trước; thành viên xóa thì rời nhóm', async () => {
    const { auth, u1, u2, fam } = await env();
    fam(u1).createGroup('Nhà');
    fam(u2).acceptInvite(fam(u1).invite('b@x.vn', 'member').id);
    await expect(auth.deleteAccount(u1, 'matkhau123')).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await auth.deleteAccount(u2, 'matkhau123');
    expect(fam(u1).view()!.members).toHaveLength(1);
    await auth.deleteAccount(u1, 'matkhau123'); // còn một mình → giải tán nhóm
    expect(fam(u1).view()).toBeNull();
  });
  it('xóa tài khoản dọn dấu vết xác thực nhưng giữ dữ liệu tài chính', async () => {
    const { auth, u1, db } = await env();
    await auth.requestPasswordReset('a@x.vn');
    await auth.deleteAccount(u1, 'matkhau123');
    for (const t of ['password_history', 'password_resets'])
      expect(db.all(`SELECT 1 FROM ${t} WHERE user_id=?`, [u1])).toHaveLength(0);
    expect(db.all('SELECT 1 FROM login_attempts')).toHaveLength(0);
    expect(db.all('SELECT 1 FROM users WHERE id=?', [u1])).toHaveLength(1); // chỉ ẩn danh, không xóa cứng
  });
  it('chủ nhóm một mình xóa tài khoản: lời mời đang chờ bị đóng, không còn nhận được', async () => {
    const { auth, u1, u2, fam, db } = await env();
    fam(u1).createGroup('Nhà');
    const inv = fam(u1).invite('b@x.vn', 'member');
    await auth.deleteAccount(u1, 'matkhau123');
    expect(
      db.all<{ status: string }>('SELECT status FROM family_invites WHERE id=?', [inv.id])[0]!
        .status,
    ).toBe('declined');
    expect(() => fam(u2).acceptInvite(inv.id)).toThrow();
  });
});
