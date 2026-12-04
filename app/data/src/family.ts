/**
 * Mục đích: dịch vụ nhóm gia đình cục bộ — tạo nhóm, mời, nhận/từ chối, đổi vai trò, gỡ, rời, chuyển quyền, giải tán,
 * chia sẻ tài khoản. Quyền và giới hạn lấy từ domain/cấu hình; không xóa cứng (dùng removed_at/unshared_at/deleted_at).
 * Quy tắc liên quan: FAM-BR-001..012.
 * Phụ thuộc: ./driver, ./services (Clock), @pfm/domain, @pfm/config.
 * Giả định (DEVIATIONS D-34): chưa có backend nên "người dùng khác" chỉ là tài khoản khác trên cùng thiết bị;
 * lời mời được nhận bằng cách đăng nhập đúng email. Chia sẻ thật giữa thiết bị cần hạ tầng.
 */
import { currentPlan, type AppConfig, type FamilyRole } from '@pfm/config';
import {
  accountBalance,
  acceptInvite as acceptInviteRule,
  assertCan,
  assertSingleOwner,
  createInvite,
  declineInvite as declineInviteRule,
  DomainError,
  effectiveStatus,
  effectOn,
  visibleAccountIds,
  type ID,
  type Invite,
  type Member,
} from '@pfm/domain';
import type { SqlDriver } from './driver';
import { Repos } from './repos';
import type { Clock } from './services';

export interface FamilyGroup {
  id: ID;
  name: string;
  ownerId: ID;
}
export interface FamilyView {
  group: FamilyGroup;
  myRole: FamilyRole;
  members: (Member & { email: string })[];
  invites: Invite[];
  /** Tài khoản đang chia sẻ trong nhóm: của tôi và của người khác. */
  sharedAccounts: { accountId: ID; ownerId: ID; name: string }[];
}

interface MemberRow {
  user_id: string;
  role: FamilyRole;
  email: string;
}

/** Tài khoản do người khác chia sẻ, chỉ đọc: số dư và vài hoạt động gần đây (không lộ tài khoản khác của họ). */
export interface SharedAccountView {
  accountId: ID;
  name: string;
  currency: string;
  ownerEmail: string;
  balanceMinor: number;
  recent: {
    id: ID;
    type: string;
    date: string;
    /** Biến động lên CHÍNH tài khoản này (có dấu). */
    effectMinor: number;
    categoryName?: string;
    description?: string;
  }[];
}

export class FamilyService {
  constructor(
    private readonly db: SqlDriver,
    /** Người dùng đang đăng nhập. */
    private readonly userId: ID,
    private readonly cfg: AppConfig,
    private readonly clock: Clock,
    private readonly newId: () => ID,
  ) {}

  private now(): Date {
    return this.clock.now();
  }
  private nowIso(): string {
    return this.now().toISOString();
  }
  private myEmail(): string {
    const r = this.db.all<{ email: string }>('SELECT email FROM users WHERE id=?', [
      this.userId,
    ])[0];
    if (!r) throw new DomainError('permission_denied');
    return r.email;
  }
  /** Nhóm đang hoạt động của người dùng và vai trò của họ; null nếu chưa thuộc nhóm nào. */
  private membership(userId: ID = this.userId): { group: FamilyGroup; role: FamilyRole } | null {
    const r = this.db.all<{ id: string; name: string; owner_id: string; role: FamilyRole }>(
      `SELECT g.id,g.name,g.owner_id,m.role FROM family_members m JOIN family_groups g ON g.id=m.group_id
       WHERE m.user_id=? AND m.removed_at IS NULL AND g.deleted_at IS NULL`,
      [userId],
    )[0];
    return r ? { group: { id: r.id, name: r.name, ownerId: r.owner_id }, role: r.role } : null;
  }
  private activeMembers(groupId: ID): (Member & { email: string })[] {
    return this.db
      .all<MemberRow>(
        `SELECT m.user_id,m.role,u.email FROM family_members m JOIN users u ON u.id=m.user_id
         WHERE m.group_id=? AND m.removed_at IS NULL ORDER BY m.joined_at, m.id`,
        [groupId],
      )
      .map((r) => ({ userId: r.user_id, role: r.role, email: r.email }));
  }
  private requireMine(): { group: FamilyGroup; role: FamilyRole } {
    const m = this.membership();
    if (!m) throw new DomainError('invalid_input', 'group');
    return m;
  }
  private rowToInvite(r: Record<string, string>): Invite {
    return {
      id: r.id!,
      groupId: r.group_id!,
      email: r.email!,
      role: r.role as Invite['role'],
      createdAt: r.created_at!,
      expiresAt: r.expires_at!,
      status: r.status as Invite['status'],
    };
  }

  /** Nhóm của tôi cùng thành viên, lời mời và tài khoản chia sẻ; null nếu chưa có nhóm. */
  view(): FamilyView | null {
    const m = this.membership();
    if (!m) return null;
    const invites = this.db
      .all<Record<string, string>>(
        'SELECT * FROM family_invites WHERE group_id=? ORDER BY created_at DESC, id DESC',
        [m.group.id],
      )
      .map((r) => this.rowToInvite(r))
      .map((i) => ({ ...i, status: effectiveStatus(i, this.now()) }));
    const sharedAccounts = this.db
      .all<{ account_id: string; owner_id: string; name: string }>(
        `SELECT s.account_id,s.owner_id,a.name FROM family_shared_accounts s JOIN accounts a ON a.id=s.account_id
         WHERE s.group_id=? AND s.unshared_at IS NULL AND a.deleted_at IS NULL ORDER BY s.shared_at, s.id`,
        [m.group.id],
      )
      .map((r) => ({ accountId: r.account_id, ownerId: r.owner_id, name: r.name }));
    return {
      group: m.group,
      myRole: m.role,
      members: this.activeMembers(m.group.id),
      invites,
      sharedAccounts,
    };
  }

  /** Tạo nhóm; người tạo là Chủ nhóm duy nhất. Mỗi người chỉ thuộc một nhóm (FAM-BR-001). */
  createGroup(name: string): FamilyGroup {
    const n = name.trim();
    if (!n) throw new DomainError('invalid_input', 'name');
    if (this.membership()) throw new DomainError('invalid_input', 'already_in_group');
    const id = this.newId();
    const now = this.nowIso();
    this.db.transaction(() => {
      this.db.run(
        'INSERT INTO family_groups (id,owner_id,name,version,created_at,updated_at) VALUES (?,?,?,1,?,?)',
        [id, this.userId, n, now, now],
      );
      this.db.run(
        "INSERT INTO family_members (id,group_id,user_id,role,joined_at) VALUES (?,?,?,'owner',?)",
        [this.newId(), id, this.userId, now],
      );
    });
    return { id, name: n, ownerId: this.userId };
  }

  /**
   * Mời thành viên bằng email. Chỉ vai trò có quyền; không mời người đã trong nhóm hoặc đang có lời mời hiệu lực;
   * tổng thành viên + lời mời đang chờ không vượt giới hạn gói (FAM-BR-011).
   */
  invite(email: string, role: Invite['role']): Invite {
    const m = this.requireMine();
    assertCan(m.role, 'invite_member', this.cfg);
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new DomainError('invalid_input', 'email');
    const v = this.view()!;
    if (v.members.some((x) => x.email === e))
      throw new DomainError('invalid_input', 'member_exists');
    if (v.invites.some((i) => i.email === e && i.status === 'pending'))
      throw new DomainError('invalid_input', 'invite_exists');
    const pending = v.invites.filter((i) => i.status === 'pending').length;
    if (v.members.length + pending >= this.cfg.plans[currentPlan(this.cfg)].maxFamilyMembers)
      throw new DomainError('limit_reached');
    const inv = createInvite(this.newId(), m.group.id, e, role, this.now(), this.cfg);
    this.db.run(
      'INSERT INTO family_invites (id,group_id,email,role,status,invited_by,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?)',
      [
        inv.id,
        inv.groupId,
        inv.email,
        inv.role,
        inv.status,
        this.userId,
        inv.createdAt,
        inv.expiresAt,
      ],
    );
    return inv;
  }

  /** Lời mời gửi tới email của tôi còn hiệu lực hoặc đã hết hạn (để hiển thị trạng thái). */
  myInvites(): (Invite & { groupName: string })[] {
    return this.db
      .all<Record<string, string>>(
        `SELECT i.*,g.name AS group_name FROM family_invites i JOIN family_groups g ON g.id=i.group_id
         WHERE i.email=? AND g.deleted_at IS NULL ORDER BY i.created_at DESC, i.id DESC`,
        [this.myEmail()],
      )
      .map((r) => {
        const i = this.rowToInvite(r);
        return { ...i, status: effectiveStatus(i, this.now()), groupName: r.group_name! };
      })
      .filter((i) => i.status === 'pending' || i.status === 'expired');
  }

  private loadInviteForMe(id: ID): Invite {
    const r = this.db.all<Record<string, string>>('SELECT * FROM family_invites WHERE id=?', [
      id,
    ])[0];
    if (!r) throw new DomainError('invalid_input', 'invite');
    const i = this.rowToInvite(r);
    if (i.email !== this.myEmail()) throw new DomainError('permission_denied');
    return i;
  }

  /** Nhận lời mời: còn hiệu lực, chưa thuộc nhóm khác, nhóm chưa đầy (FAM-BR-001/011). */
  acceptInvite(id: ID): void {
    const inv = this.loadInviteForMe(id);
    if (this.membership()) throw new DomainError('invalid_input', 'already_in_group');
    this.db.transaction(() => {
      const members = this.activeMembers(inv.groupId);
      acceptInviteRule(inv, members, currentPlan(this.cfg), this.now(), this.cfg);
      this.db.run("UPDATE family_invites SET status='accepted' WHERE id=?", [id]);
      this.db.run(
        'INSERT INTO family_members (id,group_id,user_id,role,joined_at) VALUES (?,?,?,?,?)',
        [this.newId(), inv.groupId, this.userId, inv.role, this.nowIso()],
      );
    });
  }

  /** Từ chối lời mời gửi cho tôi. */
  declineInvite(id: ID): void {
    const inv = this.loadInviteForMe(id);
    declineInviteRule(inv, this.now());
    this.db.run("UPDATE family_invites SET status='declined' WHERE id=?", [id]);
  }

  /** Thu hồi lời mời đang chờ (không xóa cứng; đánh dấu đã từ chối). */
  revokeInvite(id: ID): void {
    const m = this.requireMine();
    assertCan(m.role, 'invite_member', this.cfg);
    const r = this.db.run(
      "UPDATE family_invites SET status='declined' WHERE id=? AND group_id=? AND status='pending'",
      [id, m.group.id],
    );
    if (r.changes === 0) throw new DomainError('invalid_input', 'invite');
  }

  /** Đổi vai trò Thành viên ↔ Chỉ xem; không đổi vai trò Chủ nhóm (FAM-BR-012). */
  changeRole(userId: ID, role: 'member' | 'viewer'): void {
    const m = this.requireMine();
    assertCan(m.role, 'remove_member', this.cfg);
    const target = this.activeMembers(m.group.id).find((x) => x.userId === userId);
    if (!target || target.role === 'owner') throw new DomainError('invalid_input', 'member');
    this.db.run(
      'UPDATE family_members SET role=? WHERE group_id=? AND user_id=? AND removed_at IS NULL',
      [role, m.group.id, userId],
    );
  }

  /** Gỡ thành viên (không phải Chủ nhóm); dừng chia sẻ các tài khoản của người đó, dữ liệu của họ giữ nguyên. */
  removeMember(userId: ID): void {
    const m = this.requireMine();
    assertCan(m.role, 'remove_member', this.cfg);
    this.leaveGroup(m.group.id, userId);
  }

  /** Thành viên tự rời nhóm; Chủ nhóm phải chuyển quyền hoặc giải tán trước. */
  leave(): void {
    const m = this.requireMine();
    if (m.role === 'owner') throw new DomainError('permission_denied');
    this.leaveGroup(m.group.id, this.userId);
  }

  private leaveGroup(groupId: ID, userId: ID): void {
    const target = this.activeMembers(groupId).find((x) => x.userId === userId);
    if (!target || target.role === 'owner') throw new DomainError('invalid_input', 'member');
    const now = this.nowIso();
    this.db.transaction(() => {
      this.db.run(
        'UPDATE family_members SET removed_at=? WHERE group_id=? AND user_id=? AND removed_at IS NULL',
        [now, groupId, userId],
      );
      this.db.run(
        'UPDATE family_shared_accounts SET unshared_at=? WHERE group_id=? AND owner_id=? AND unshared_at IS NULL',
        [now, groupId, userId],
      );
    });
  }

  /** Chuyển quyền Chủ nhóm cho một thành viên; chủ cũ thành Thành viên; luôn đúng một chủ (FAM-BR-012). */
  transferOwnership(toUserId: ID): void {
    const m = this.requireMine();
    if (m.role !== 'owner') throw new DomainError('permission_denied');
    const members = this.activeMembers(m.group.id);
    if (toUserId === this.userId || !members.some((x) => x.userId === toUserId))
      throw new DomainError('invalid_input', 'member');
    this.db.transaction(() => {
      this.db.run(
        "UPDATE family_members SET role='member' WHERE group_id=? AND user_id=? AND removed_at IS NULL",
        [m.group.id, this.userId],
      );
      this.db.run(
        "UPDATE family_members SET role='owner' WHERE group_id=? AND user_id=? AND removed_at IS NULL",
        [m.group.id, toUserId],
      );
      this.db.run('UPDATE family_groups SET owner_id=?,version=version+1,updated_at=? WHERE id=?', [
        toUserId,
        this.nowIso(),
        m.group.id,
      ]);
      assertSingleOwner(this.activeMembers(m.group.id));
    });
  }

  /** Giải tán nhóm (chỉ Chủ nhóm): đóng nhóm, gỡ mọi thành viên, dừng chia sẻ; dữ liệu cá nhân giữ nguyên. */
  disband(): void {
    const m = this.requireMine();
    if (m.role !== 'owner') throw new DomainError('permission_denied');
    const now = this.nowIso();
    this.db.transaction(() => {
      this.db.run(
        'UPDATE family_groups SET deleted_at=?,updated_at=?,version=version+1 WHERE id=?',
        [now, now, m.group.id],
      );
      this.db.run(
        'UPDATE family_members SET removed_at=? WHERE group_id=? AND removed_at IS NULL',
        [now, m.group.id],
      );
      this.db.run(
        'UPDATE family_shared_accounts SET unshared_at=? WHERE group_id=? AND unshared_at IS NULL',
        [now, m.group.id],
      );
      this.db.run(
        "UPDATE family_invites SET status='declined' WHERE group_id=? AND status='pending'",
        [m.group.id],
      );
    });
  }

  /**
   * Chia sẻ hoặc dừng chia sẻ MỘT tài khoản của tôi với nhóm. Chỉ chủ tài khoản được chia sẻ;
   * người xem không chia sẻ được. Dừng chia sẻ: chủ tài khoản hoặc Chủ nhóm (FAM-BR-004/008).
   */
  setAccountShared(accountId: ID, shared: boolean): void {
    const m = this.requireMine();
    const acc = this.db.all<{ user_id: string; archived: number }>(
      'SELECT user_id,archived FROM accounts WHERE id=? AND deleted_at IS NULL',
      [accountId],
    )[0];
    if (!acc) throw new DomainError('account_missing');
    if (shared && acc.archived) throw new DomainError('account_archived');
    const now = this.nowIso();
    if (shared) {
      assertCan(m.role, 'create_txn', this.cfg);
      if (acc.user_id !== this.userId) throw new DomainError('permission_denied');
      if (
        this.db.all(
          'SELECT 1 FROM family_shared_accounts WHERE group_id=? AND account_id=? AND unshared_at IS NULL',
          [m.group.id, accountId],
        ).length > 0
      )
        return;
      this.db.run(
        'INSERT INTO family_shared_accounts (id,group_id,account_id,owner_id,shared_at) VALUES (?,?,?,?,?)',
        [this.newId(), m.group.id, accountId, this.userId, now],
      );
      return;
    }
    if (acc.user_id !== this.userId) assertCan(m.role, 'stop_sharing_account', this.cfg);
    this.db.run(
      'UPDATE family_shared_accounts SET unshared_at=? WHERE group_id=? AND account_id=? AND unshared_at IS NULL',
      [now, m.group.id, accountId],
    );
  }

  /** Mã tài khoản tôi được thấy: của tôi cộng tài khoản người khác chia sẻ trong nhóm (FAM-BR-004). */
  visibleAccounts(): ID[] {
    const own = this.db
      .all<{ id: string }>('SELECT id FROM accounts WHERE user_id=? AND deleted_at IS NULL', [
        this.userId,
      ])
      .map((r) => r.id);
    const m = this.membership();
    const shared = m
      ? this.db
          .all<{ account_id: string }>(
            'SELECT account_id FROM family_shared_accounts WHERE group_id=? AND unshared_at IS NULL AND owner_id<>?',
            [m.group.id, this.userId],
          )
          .map((r) => r.account_id)
      : [];
    return visibleAccountIds(own, shared);
  }

  /**
   * Số dư và hoạt động gần đây của các tài khoản người khác chia sẻ cho nhóm của tôi (chỉ đọc, FAM-BR-004/006).
   * Cần quyền xem tài khoản chung; không trả tên tài khoản đối ứng của giao dịch chuyển khoản.
   * @param recentLimit số giao dịch gần nhất mỗi tài khoản
   */
  sharedAccountViews(recentLimit = 5): SharedAccountView[] {
    const m = this.membership();
    if (!m) return [];
    assertCan(m.role, 'view_shared_account', this.cfg);
    const rows = this.db.all<{ account_id: string; owner_id: string; email: string }>(
      `SELECT s.account_id,s.owner_id,u.email FROM family_shared_accounts s JOIN users u ON u.id=s.owner_id
       WHERE s.group_id=? AND s.unshared_at IS NULL AND s.owner_id<>? ORDER BY s.shared_at, s.id`,
      [m.group.id, this.userId],
    );
    const out: SharedAccountView[] = [];
    for (const r of rows) {
      const repos = new Repos(this.db, r.owner_id);
      const acc = repos.listAccounts().find((a) => a.id === r.account_id);
      if (!acc) continue;
      const all = repos.listTxns({ accountId: acc.id });
      const cats = new Map(repos.listCategories().map((c) => [c.id, c.name]));
      out.push({
        accountId: acc.id,
        name: acc.name,
        currency: acc.currency,
        ownerEmail: r.email,
        balanceMinor: accountBalance(acc, all),
        recent: all.slice(0, recentLimit).map((t) => ({
          id: t.id,
          type: t.type,
          date: t.date,
          effectMinor: effectOn(t, acc.id),
          categoryName: 'categoryId' in t && t.categoryId ? cats.get(t.categoryId) : undefined,
          description: t.description,
        })),
      });
    }
    return out;
  }
}
