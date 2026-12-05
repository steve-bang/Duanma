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
  canEditTxn,
  sumInBase,
  type FxNote,
  type Money,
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
import { LedgerService, type Clock } from './services';

export interface FamilyGroup {
  id: ID;
  name: string;
  ownerId: ID;
}
export type FamilyMemberView = Member & {
  email: string;
  /** Tên hiển thị (hồ sơ) hoặc phần trước @ của email. */
  name: string;
  joinedAt: string;
  /** Quyền xem tài khoản chung của riêng thành viên này (Chủ nhóm luôn có). */
  canViewShared: boolean;
};
export interface FamilyView {
  group: FamilyGroup;
  myRole: FamilyRole;
  members: FamilyMemberView[];
  invites: Invite[];
  /** Tài khoản đang chia sẻ trong nhóm: của tôi và của người khác. */
  sharedAccounts: { accountId: ID; ownerId: ID; name: string }[];
}

interface MemberRow {
  user_id: string;
  role: FamilyRole;
  email: string;
  display_name: string | null;
  joined_at: string;
  can_view_shared: number;
}
const localName = (email: string): string => email.split('@')[0] || email;

/** Một tài khoản đang chia sẻ trong nhóm kèm người sở hữu (FAM-06). */
export interface SharedOverviewItem {
  accountId: ID;
  name: string;
  currency: string;
  balanceMinor: number;
  ownerId: ID;
  ownerName: string;
  isMine: boolean;
  /** Số thành viên xem được tài khoản này. */
  viewers: number;
}
export interface FamilyActivityItem {
  id: ID;
  accountId: ID;
  ownerId: ID;
  ownerName: string;
  /** Người ghi giao dịch (createdBy; trống thì là chủ tài khoản). */
  byId: ID;
  byName: string;
  /** Tôi có sửa/xóa được giao dịch này không (FAM-BR-006). */
  canEdit: boolean;
  accountName: string;
  type: string;
  date: string;
  effectMinor: number;
  currency: string;
  categoryName?: string;
  description?: string;
}
export interface FamilyDashboard {
  currency: string;
  balanceMinor: number;
  incomeMinor: number;
  expenseMinor: number;
  byMember: { userId: ID; name: string; expenseMinor: number }[];
  latest?: FamilyActivityItem;
  /** Tiền tệ thiếu/lỗi thời tỷ giá: khoản đó chưa (đầy đủ) có trong tổng. */
  notes: FxNote[];
}
export interface FamilyBudgetView {
  currency: string;
  /** null = chưa đặt ngân sách chung. */
  limitMinor: number | null;
  spentMinor: number;
  byCategory: { name: string; spentMinor: number; limitMinor?: number }[];
  notes: FxNote[];
}
export interface FamilyGoalSummary {
  id: ID;
  name: string;
  currency: string;
  targetMinor: number;
  savedMinor: number;
}
export interface FamilyGoalView extends FamilyGoalSummary {
  byMember: { userId: ID; name: string; savedMinor: number }[];
  contributions: { id: ID; userId: ID; name: string; amountMinor: number; date: string }[];
}
export interface RemovalNotice {
  groupName: string;
  reason: 'removed' | 'disbanded';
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
  private activeMembers(groupId: ID): FamilyMemberView[] {
    return this.db
      .all<MemberRow>(
        `SELECT m.user_id,m.role,m.joined_at,m.can_view_shared,u.email,u.display_name FROM family_members m JOIN users u ON u.id=m.user_id
         WHERE m.group_id=? AND m.removed_at IS NULL ORDER BY m.joined_at, m.id`,
        [groupId],
      )
      .map((r) => ({
        userId: r.user_id,
        role: r.role,
        email: r.email,
        name: r.display_name?.trim() || localName(r.email),
        joinedAt: r.joined_at,
        canViewShared: r.role === 'owner' || r.can_view_shared === 1,
      }));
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
      code: r.code ?? undefined,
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
    const inv = {
      ...createInvite(this.newId(), m.group.id, e, role, this.now(), this.cfg),
      code: this.newInviteCode(),
    };
    this.db.run(
      'INSERT INTO family_invites (id,group_id,email,role,status,invited_by,created_at,expires_at,code) VALUES (?,?,?,?,?,?,?,?,?)',
      [
        inv.id,
        inv.groupId,
        inv.email,
        inv.role,
        inv.status,
        this.userId,
        inv.createdAt,
        inv.expiresAt,
        inv.code,
      ],
    );
    return inv;
  }

  /** Mã ngắn, duy nhất, lấy từ phần ngẫu nhiên của một ID mới (độ dài theo cấu hình). */
  private newInviteCode(): string {
    for (;;) {
      const c = this.newId().replace(/-/g, '').slice(-this.cfg.inviteCodeLength).toUpperCase();
      if (this.db.all('SELECT 1 FROM family_invites WHERE code=?', [c]).length === 0) return c;
    }
  }

  /**
   * Gửi lại lời mời hết hạn (hoặc làm mới lời mời đang chờ): giữ email, vai trò, mã; hạn mới theo cấu hình.
   * Vẫn tính vào giới hạn gói (FAM-BR-011).
   */
  resendInvite(id: ID): Invite {
    const m = this.requireMine();
    assertCan(m.role, 'invite_member', this.cfg);
    const r = this.db.all<Record<string, string>>(
      'SELECT * FROM family_invites WHERE id=? AND group_id=?',
      [id, m.group.id],
    )[0];
    if (!r) throw new DomainError('invalid_input', 'invite');
    const inv = this.rowToInvite(r);
    const st = effectiveStatus(inv, this.now());
    if (st !== 'expired' && st !== 'pending') throw new DomainError('invalid_input', 'invite');
    const v = this.view()!;
    const others = v.invites.filter((i) => i.status === 'pending' && i.id !== id).length;
    if (v.members.length + others >= this.cfg.plans[currentPlan(this.cfg)].maxFamilyMembers)
      throw new DomainError('limit_reached');
    const fresh = createInvite(id, m.group.id, inv.email, inv.role, this.now(), this.cfg);
    this.db.run("UPDATE family_invites SET status='pending',created_at=?,expires_at=? WHERE id=?", [
      fresh.createdAt,
      fresh.expiresAt,
      id,
    ]);
    return { ...fresh, code: inv.code };
  }

  /** Tìm lời mời gửi cho email của tôi theo mã (FAM-03b). Mã của người khác hoặc đã dùng thì báo lỗi. */
  inviteByCode(code: string): Invite & { groupName: string } {
    const c = code.trim().toUpperCase();
    const r = this.db.all<Record<string, string>>(
      `SELECT i.*,g.name AS group_name FROM family_invites i JOIN family_groups g ON g.id=i.group_id
       WHERE i.code=? AND g.deleted_at IS NULL`,
      [c],
    )[0];
    if (!c || !r || r.email !== this.myEmail()) throw new DomainError('invalid_input', 'invite');
    const i = this.rowToInvite(r);
    const status = effectiveStatus(i, this.now());
    if (status !== 'pending' && status !== 'expired')
      throw new DomainError('invalid_input', 'invite');
    return { ...i, status, groupName: r.group_name! };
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
    this.leaveGroup(m.group.id, userId, 'removed');
  }

  /** Thành viên tự rời nhóm; Chủ nhóm phải chuyển quyền hoặc giải tán trước. */
  leave(): void {
    const m = this.requireMine();
    if (m.role === 'owner') throw new DomainError('permission_denied');
    this.leaveGroup(m.group.id, this.userId, 'left');
  }

  private leaveGroup(groupId: ID, userId: ID, reason: 'removed' | 'left'): void {
    const target = this.activeMembers(groupId).find((x) => x.userId === userId);
    if (!target || target.role === 'owner') throw new DomainError('invalid_input', 'member');
    const now = this.nowIso();
    this.db.transaction(() => {
      this.db.run(
        'UPDATE family_members SET removed_at=?,removed_reason=?,notice_seen_at=? WHERE group_id=? AND user_id=? AND removed_at IS NULL',
        [now, reason, reason === 'left' ? now : null, groupId, userId],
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
        "UPDATE family_members SET removed_at=?,removed_reason='disbanded',notice_seen_at=CASE WHEN user_id=? THEN ? END WHERE group_id=? AND removed_at IS NULL",
        [now, this.userId, now, m.group.id],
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
    this.assertCanView(m.role);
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

  /** Có xem được tài khoản người khác chia sẻ không: vai trò cho phép VÀ công tắc của riêng thành viên còn bật. */
  private assertCanView(role: FamilyRole): void {
    assertCan(role, 'view_shared_account', this.cfg);
    const r = this.db.all<{ can_view_shared: number }>(
      'SELECT can_view_shared FROM family_members WHERE user_id=? AND removed_at IS NULL',
      [this.userId],
    )[0];
    if (role !== 'owner' && r && r.can_view_shared !== 1)
      throw new DomainError('permission_denied');
  }

  /** Chủ nhóm bật/tắt quyền xem tài khoản chung của một thành viên (FAM-05). Chủ nhóm không bị đổi. */
  setMemberPermissions(userId: ID, p: { viewShared: boolean }): void {
    const m = this.requireMine();
    assertCan(m.role, 'remove_member', this.cfg);
    const t = this.activeMembers(m.group.id).find((x) => x.userId === userId);
    if (!t || t.role === 'owner') throw new DomainError('invalid_input', 'member');
    this.db.run(
      'UPDATE family_members SET can_view_shared=? WHERE group_id=? AND user_id=? AND removed_at IS NULL',
      [p.viewShared ? 1 : 0, m.group.id, userId],
    );
  }

  /** Các tài khoản đang chia sẻ mà tôi được xem: của tôi luôn có; của người khác cần quyền xem. */
  private accessibleShared(): {
    m: { group: FamilyGroup; role: FamilyRole };
    items: { accountId: ID; ownerId: ID; ownerName: string; isMine: boolean }[];
    members: FamilyMemberView[];
  } | null {
    const m = this.membership();
    if (!m) return null;
    const members = this.activeMembers(m.group.id);
    let canOthers = true;
    try {
      this.assertCanView(m.role);
    } catch {
      canOthers = false;
    }
    const name = new Map(members.map((x) => [x.userId, x.name]));
    const items = this.db
      .all<{ account_id: string; owner_id: string }>(
        'SELECT account_id,owner_id FROM family_shared_accounts WHERE group_id=? AND unshared_at IS NULL ORDER BY shared_at, id',
        [m.group.id],
      )
      .filter((r) => r.owner_id === this.userId || canOthers)
      .map((r) => ({
        accountId: r.account_id,
        ownerId: r.owner_id,
        ownerName: name.get(r.owner_id) ?? '',
        isMine: r.owner_id === this.userId,
      }));
    return { m, items, members };
  }

  /** Tổng quan tài khoản chung (FAM-06): số dư, người chia sẻ, số người xem được. */
  sharedOverview(): SharedOverviewItem[] {
    const s = this.accessibleShared();
    if (!s) return [];
    const viewers = s.members.filter((x) => x.canViewShared).length;
    const out: SharedOverviewItem[] = [];
    for (const it of s.items) {
      const repos = new Repos(this.db, it.ownerId);
      const acc = repos.listAccounts().find((a) => a.id === it.accountId);
      if (!acc) continue;
      out.push({
        accountId: acc.id,
        name: acc.name,
        currency: acc.currency,
        balanceMinor: accountBalance(acc, repos.listTxns({ accountId: acc.id })),
        ownerId: it.ownerId,
        ownerName: it.ownerName,
        isMine: it.isMine,
        viewers,
      });
    }
    return out;
  }

  /** Chia sẻ đúng tập tài khoản của tôi này với nhóm (FAM-07): bật các tài khoản được chọn, dừng phần còn lại. */
  setSharedAccounts(accountIds: ID[]): void {
    const m = this.requireMine();
    const mine = new Set(
      this.db
        .all<{ account_id: string }>(
          'SELECT account_id FROM family_shared_accounts WHERE group_id=? AND owner_id=? AND unshared_at IS NULL',
          [m.group.id, this.userId],
        )
        .map((r) => r.account_id),
    );
    const want = new Set(accountIds);
    this.db.transaction(() => {
      for (const id of want) if (!mine.has(id)) this.setAccountShared(id, true);
      for (const id of mine) if (!want.has(id)) this.setAccountShared(id, false);
    });
  }

  /** Giao dịch trong các tài khoản chung, gần nhất trước; lọc theo NGƯỜI GHI (FAM-11). */
  activity(opts: { userId?: ID; limit?: number } = {}): FamilyActivityItem[] {
    const s = this.accessibleShared();
    if (!s) return [];
    const names = new Map(s.members.map((x) => [x.userId, x.name]));
    const out: (FamilyActivityItem & { at: string })[] = [];
    for (const it of s.items) {
      const repos = new Repos(this.db, it.ownerId);
      const acc = repos.listAccounts().find((a) => a.id === it.accountId);
      if (!acc) continue;
      const cats = new Map(repos.listCategories().map((c) => [c.id, c.name]));
      for (const t of repos.listTxns({ accountId: acc.id })) {
        if (t.type === 'adjustment') continue;
        const byId = t.createdBy ?? it.ownerId;
        if (opts.userId && byId !== opts.userId) continue;
        out.push({
          id: t.id,
          accountId: acc.id,
          ownerId: it.ownerId,
          ownerName: it.ownerName,
          byId,
          byName: names.get(byId) ?? '',
          canEdit: canEditTxn(s.m.role, this.userId, t, this.cfg),
          accountName: acc.name,
          type: t.type,
          date: t.date,
          effectMinor: effectOn(t, acc.id),
          currency: acc.currency,
          categoryName: 'categoryId' in t && t.categoryId ? cats.get(t.categoryId) : undefined,
          description: t.description,
          at: t.createdAt,
        });
      }
    }
    out.sort((a, b) => (a.date === b.date ? (a.at < b.at ? 1 : -1) : a.date < b.date ? 1 : -1));
    return out.slice(0, opts.limit ?? 50).map(({ at: _at, ...rest }) => rest);
  }

  /** Chủ tài khoản đang chia sẻ mà tôi được dùng (kiểm tra thành viên, quyền xem và tài khoản còn chia sẻ). */
  private sharedAccountOwner(accountId: ID): { ownerId: ID; role: FamilyRole } {
    const s = this.accessibleShared();
    if (!s) throw new DomainError('invalid_input', 'group');
    const it = s.items.find((x) => x.accountId === accountId);
    if (!it) throw new DomainError('permission_denied');
    return { ownerId: it.ownerId, role: s.m.role };
  }

  /** Danh mục (chi/thu) của chủ tài khoản chung, để thành viên chọn khi ghi giao dịch vào đó. */
  sharedCategories(accountId: ID): { id: ID; name: string; type: 'income' | 'expense' }[] {
    const { ownerId } = this.sharedAccountOwner(accountId);
    return new Repos(this.db, ownerId)
      .listCategories()
      .filter((c) => !c.archived && !c.deletedAt)
      .map((c) => ({ id: c.id, name: c.name, type: c.type }));
  }

  /**
   * Ghi khoản chi/thu vào tài khoản chung (của tôi hoặc của người khác). Giao dịch thuộc chủ tài khoản (số dư, báo cáo của họ),
   * `createdBy` là tôi để biết ai ghi (FAM-BR-006). Cần quyền tạo giao dịch; Chỉ xem không ghi được.
   */
  addSharedTxn(
    accountId: ID,
    input: {
      type: 'expense' | 'income';
      categoryId: ID;
      amountMinor: number;
      date: string;
      description?: string;
    },
  ): void {
    const { ownerId, role } = this.sharedAccountOwner(accountId);
    assertCan(role, 'create_txn', this.cfg);
    new LedgerService(new Repos(this.db, ownerId), this.cfg, this.clock, this.newId).createTxn({
      ...input,
      accountId,
      createdBy: this.userId,
    });
  }

  /** Xóa mềm một giao dịch trong tài khoản chung: người ghi xóa giao dịch của mình, Chủ nhóm xóa mọi giao dịch (FAM-BR-006). */
  removeSharedTxn(accountId: ID, txnId: ID): void {
    const { ownerId, role } = this.sharedAccountOwner(accountId);
    const repos = new Repos(this.db, ownerId);
    const t = repos.getTxn(txnId);
    if (!t || t.deletedAt) throw new DomainError('invalid_input', 'txn');
    const touches =
      'accountId' in t
        ? t.accountId === accountId
        : t.fromAccountId === accountId || t.toAccountId === accountId;
    if (!touches) throw new DomainError('invalid_input', 'txn');
    if (!canEditTxn(role, this.userId, { ...t, createdBy: t.createdBy ?? ownerId }, this.cfg))
      throw new DomainError('permission_denied');
    new LedgerService(repos, this.cfg, this.clock, this.newId).deleteTxn(txnId, t.version);
  }

  private today(): string {
    return this.nowIso().slice(0, 10);
  }

  /**
   * Số dư, thu, chi theo tháng trên các tài khoản chung, quy về tiền tệ gốc theo tỷ giá của tôi (khoản thiếu tỷ giá
   * không cộng và ghi vào `notes`). Chi tính theo người ghi.
   */
  private monthSpend(month: string): {
    expense: number;
    income: number;
    byMember: Map<ID, number>;
    byCategory: Map<string, number>;
    balance: number;
    members: FamilyMemberView[];
    notes: FxNote[];
  } {
    const s = this.accessibleShared();
    const res = {
      expense: 0,
      income: 0,
      byMember: new Map<ID, number>(),
      byCategory: new Map<string, number>(),
      balance: 0,
      members: s?.members ?? [],
      notes: [] as FxNote[],
    };
    if (!s) return res;
    const rates = new Repos(this.db, this.userId).listRates();
    const today = this.today();
    const noteMap = new Map<string, FxNote>();
    const conv = (m: Money): number => {
      const r = sumInBase([m], rates, today, this.cfg);
      for (const n of r.notes) noteMap.set(n.currency, n);
      return r.totalMinor;
    };
    for (const it of s.items) {
      const repos = new Repos(this.db, it.ownerId);
      const acc = repos.listAccounts().find((a) => a.id === it.accountId);
      if (!acc) continue;
      const all = repos.listTxns({ accountId: acc.id });
      res.balance += conv({ minor: accountBalance(acc, all), currency: acc.currency });
      const cats = new Map(repos.listCategories().map((c) => [c.id, c.name]));
      for (const t of all) {
        if (t.date.slice(0, 7) !== month) continue;
        if (t.type === 'income')
          res.income += conv({ minor: t.amountMinor, currency: acc.currency });
        if (t.type === 'expense' || t.type === 'refund') {
          const base = conv({ minor: t.amountMinor, currency: acc.currency });
          const amt = t.type === 'expense' ? base : -base;
          res.expense += amt;
          const by = t.createdBy ?? it.ownerId;
          res.byMember.set(by, (res.byMember.get(by) ?? 0) + amt);
          const cn = ('categoryId' in t && t.categoryId ? cats.get(t.categoryId) : undefined) ?? '';
          res.byCategory.set(cn, (res.byCategory.get(cn) ?? 0) + amt);
        }
      }
    }
    res.notes = [...noteMap.values()];
    return res;
  }

  /** Dashboard gia đình (FAM-09) cho một tháng 'YYYY-MM'. */
  dashboard(month: string): FamilyDashboard | null {
    if (!this.membership()) return null;
    const r = this.monthSpend(month);
    return {
      currency: this.cfg.baseCurrency,
      balanceMinor: r.balance,
      incomeMinor: r.income,
      expenseMinor: r.expense,
      byMember: r.members
        .map((x) => ({
          userId: x.userId,
          name: x.name,
          expenseMinor: r.byMember.get(x.userId) ?? 0,
        }))
        .sort((a, b) => b.expenseMinor - a.expenseMinor),
      latest: this.activity({ limit: 1 })[0],
      notes: r.notes,
    };
  }

  /** Ngân sách chung (FAM-12): hạn mức tổng + theo danh mục do Chủ nhóm đặt, đã chi trong tháng. */
  budget(month: string): FamilyBudgetView | null {
    const m = this.membership();
    if (!m) return null;
    const row = this.db.all<{ amount_minor: number }>(
      'SELECT amount_minor FROM family_budgets WHERE group_id=? AND deleted_at IS NULL',
      [m.group.id],
    )[0];
    const limits = new Map(
      this.db
        .all<{ name: string; amount_minor: number }>(
          'SELECT name,amount_minor FROM family_budget_categories WHERE group_id=? AND deleted_at IS NULL',
          [m.group.id],
        )
        .map((r) => [r.name, r.amount_minor]),
    );
    const r = this.monthSpend(month);
    const names = new Set([...r.byCategory.keys(), ...limits.keys()]);
    return {
      currency: this.cfg.baseCurrency,
      limitMinor: row?.amount_minor ?? null,
      spentMinor: r.expense,
      byCategory: [...names]
        .map((name) => ({
          name,
          spentMinor: Math.max(0, r.byCategory.get(name) ?? 0),
          ...(limits.has(name) ? { limitMinor: limits.get(name) } : {}),
        }))
        .filter((c) => c.spentMinor > 0 || c.limitMinor !== undefined)
        .sort((a, b) => b.spentMinor - a.spentMinor || a.name.localeCompare(b.name)),
      notes: r.notes,
    };
  }

  /** Tên danh mục chi của chủ các tài khoản chung, để Chủ nhóm đặt hạn mức theo danh mục. */
  budgetCategoryNames(): string[] {
    const s = this.accessibleShared();
    if (!s) return [];
    const names = new Set<string>();
    for (const o of new Set(s.items.map((i) => i.ownerId)))
      for (const c of new Repos(this.db, o).listCategories())
        if (c.type === 'expense' && !c.archived && !c.deletedAt) names.add(c.name);
    return [...names].sort((a, b) => a.localeCompare(b));
  }

  /**
   * Đặt hạn mức ngân sách chung (chỉ vai trò có quyền quản lý, FAM-BR-010). `categories` bỏ trống = giữ nguyên hạn mức theo danh mục;
   * truyền mảng (kể cả rỗng) = thay toàn bộ (cũ xóa mềm). Tổng hạn mức danh mục không vượt hạn mức tổng.
   */
  setBudget(amountMinor: number, categories?: { name: string; amountMinor: number }[]): void {
    const m = this.requireMine();
    assertCan(m.role, 'manage_shared_budget', this.cfg);
    if (!Number.isInteger(amountMinor) || amountMinor <= 0)
      throw new DomainError('invalid_input', 'amount');
    if (categories) {
      const seen = new Set<string>();
      let sum = 0;
      for (const c of categories) {
        const key = c.name.trim().toLowerCase();
        if (!key || seen.has(key)) throw new DomainError('invalid_input', 'category');
        if (!Number.isInteger(c.amountMinor) || c.amountMinor <= 0)
          throw new DomainError('invalid_input', 'amount');
        seen.add(key);
        sum += c.amountMinor;
      }
      if (sum > amountMinor) throw new DomainError('invalid_input', 'category_sum');
    }
    const now = this.nowIso();
    this.db.transaction(() => {
      const r = this.db.run(
        'UPDATE family_budgets SET amount_minor=?,version=version+1,updated_at=? WHERE group_id=? AND deleted_at IS NULL',
        [amountMinor, now, m.group.id],
      );
      if (r.changes === 0)
        this.db.run(
          'INSERT INTO family_budgets (id,group_id,amount_minor,currency,version,created_at,updated_at) VALUES (?,?,?,?,1,?,?)',
          [this.newId(), m.group.id, amountMinor, this.cfg.baseCurrency, now, now],
        );
      if (categories) {
        this.db.run(
          'UPDATE family_budget_categories SET deleted_at=?,updated_at=? WHERE group_id=? AND deleted_at IS NULL',
          [now, now, m.group.id],
        );
        for (const c of categories)
          this.db.run(
            'INSERT INTO family_budget_categories (id,group_id,name,amount_minor,version,created_at,updated_at) VALUES (?,?,?,?,1,?,?)',
            [this.newId(), m.group.id, c.name.trim(), c.amountMinor, now, now],
          );
      }
    });
  }

  /** Mục tiêu chung của nhóm kèm số đã đóng góp (không tính lần đã hủy). */
  goals(): FamilyGoalSummary[] {
    const m = this.membership();
    if (!m) return [];
    return this.db
      .all<{ id: string; name: string; currency: string; target_minor: number; saved: number }>(
        `SELECT g.id,g.name,g.currency,g.target_minor,
           COALESCE((SELECT SUM(c.amount_minor) FROM family_contributions c WHERE c.goal_id=g.id AND c.voided_at IS NULL),0) AS saved
         FROM family_goals g WHERE g.group_id=? AND g.deleted_at IS NULL ORDER BY g.created_at, g.id`,
        [m.group.id],
      )
      .map((r) => ({
        id: r.id,
        name: r.name,
        currency: r.currency,
        targetMinor: r.target_minor,
        savedMinor: r.saved,
      }));
  }

  /** Chi tiết một mục tiêu chung: tổng theo từng thành viên và các lần đóng góp (GOAL-13). */
  goalView(goalId: ID): FamilyGoalView | null {
    const m = this.membership();
    const g = this.goals().find((x) => x.id === goalId);
    if (!m || !g) return null;
    const names = new Map(this.activeMembers(m.group.id).map((x) => [x.userId, x.name]));
    const rows = this.db.all<{
      id: string;
      user_id: string;
      amount_minor: number;
      contributed_on: string;
      email: string;
      display_name: string | null;
    }>(
      `SELECT c.id,c.user_id,c.amount_minor,c.contributed_on,u.email,u.display_name FROM family_contributions c JOIN users u ON u.id=c.user_id
       WHERE c.goal_id=? AND c.voided_at IS NULL ORDER BY c.contributed_on DESC, c.created_at DESC, c.id DESC`,
      [goalId],
    );
    const contributions = rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      name: names.get(r.user_id) ?? (r.display_name?.trim() || localName(r.email)),
      amountMinor: r.amount_minor,
      date: r.contributed_on,
    }));
    const by = new Map<ID, number>();
    for (const c of contributions) by.set(c.userId, (by.get(c.userId) ?? 0) + c.amountMinor);
    const byMember = [...by]
      .map(([userId, savedMinor]) => ({
        userId,
        name: contributions.find((c) => c.userId === userId)!.name,
        savedMinor,
      }))
      .sort((a, b) => b.savedMinor - a.savedMinor);
    return { ...g, byMember, contributions };
  }

  /** Tạo mục tiêu chung (chỉ vai trò có quyền quản lý, FAM-BR-010). */
  createGoal(name: string, targetMinor: number): ID {
    const m = this.requireMine();
    assertCan(m.role, 'manage_shared_budget', this.cfg);
    if (!name.trim()) throw new DomainError('invalid_input', 'name');
    if (!Number.isInteger(targetMinor) || targetMinor <= 0)
      throw new DomainError('invalid_input', 'amount');
    const id = this.newId();
    const now = this.nowIso();
    this.db.run(
      'INSERT INTO family_goals (id,group_id,name,target_minor,currency,version,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)',
      [id, m.group.id, name.trim(), targetMinor, this.cfg.baseCurrency, now, now],
    );
    return id;
  }

  /** Đổi tên / số tiền mục tiêu chung (chỉ vai trò quản lý). */
  updateGoal(goalId: ID, patch: { name?: string; targetMinor?: number }): void {
    const m = this.requireMine();
    assertCan(m.role, 'manage_shared_budget', this.cfg);
    const g = this.goals().find((x) => x.id === goalId);
    if (!g) throw new DomainError('invalid_input', 'goal');
    const name = patch.name === undefined ? g.name : patch.name.trim();
    const target = patch.targetMinor ?? g.targetMinor;
    if (!name) throw new DomainError('invalid_input', 'name');
    if (!Number.isInteger(target) || target <= 0) throw new DomainError('invalid_input', 'amount');
    this.db.run(
      'UPDATE family_goals SET name=?,target_minor=?,version=version+1,updated_at=? WHERE id=?',
      [name, target, this.nowIso(), goalId],
    );
  }

  /** Xóa mềm mục tiêu chung (ẩn khỏi nhóm; các lần đóng góp vẫn lưu trong dữ liệu). Chỉ vai trò quản lý. */
  archiveGoal(goalId: ID): void {
    const m = this.requireMine();
    assertCan(m.role, 'manage_shared_budget', this.cfg);
    if (!this.goals().some((x) => x.id === goalId)) throw new DomainError('invalid_input', 'goal');
    const now = this.nowIso();
    this.db.run('UPDATE family_goals SET deleted_at=?,updated_at=?,version=version+1 WHERE id=?', [
      now,
      now,
      goalId,
    ]);
  }

  /** Ghi một lần đóng góp cho mục tiêu chung. Chỉ đánh dấu cho mục tiêu, không trừ tiền tài khoản (GOAL-13). */
  contribute(goalId: ID, amountMinor: number, date: string): void {
    const m = this.requireMine();
    assertCan(m.role, 'contribute_shared_goal', this.cfg);
    if (!this.goals().some((g) => g.id === goalId)) throw new DomainError('invalid_input', 'goal');
    if (!Number.isInteger(amountMinor) || amountMinor <= 0)
      throw new DomainError('invalid_input', 'amount');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new DomainError('invalid_input', 'date');
    this.db.run(
      'INSERT INTO family_contributions (id,goal_id,user_id,amount_minor,contributed_on,created_at) VALUES (?,?,?,?,?,?)',
      [this.newId(), goalId, this.userId, amountMinor, date, this.nowIso()],
    );
  }

  /** Hủy một lần đóng góp (không xóa cứng): người đóng góp hoặc vai trò quản lý. */
  voidContribution(id: ID): void {
    const m = this.requireMine();
    const r = this.db.all<{ user_id: string; goal_id: string }>(
      'SELECT user_id,goal_id FROM family_contributions WHERE id=? AND voided_at IS NULL',
      [id],
    )[0];
    if (!r || !this.goals().some((g) => g.id === r.goal_id))
      throw new DomainError('invalid_input', 'contribution');
    if (r.user_id !== this.userId) assertCan(m.role, 'manage_shared_budget', this.cfg);
    this.db.run('UPDATE family_contributions SET voided_at=? WHERE id=?', [this.nowIso(), id]);
  }

  /** Thông báo "bị gỡ khỏi nhóm / nhóm đã giải tán" chưa xem (FAM-14); null nếu đang thuộc nhóm hoặc đã xem. */
  removalNotice(): RemovalNotice | null {
    if (this.membership()) return null;
    const r = this.db.all<{ name: string; removed_reason: 'removed' | 'disbanded' }>(
      `SELECT g.name,m.removed_reason FROM family_members m JOIN family_groups g ON g.id=m.group_id
       WHERE m.user_id=? AND m.removed_at IS NOT NULL AND m.notice_seen_at IS NULL AND m.removed_reason IN ('removed','disbanded')
       ORDER BY m.removed_at DESC LIMIT 1`,
      [this.userId],
    )[0];
    return r ? { groupName: r.name, reason: r.removed_reason } : null;
  }

  /** Đánh dấu đã xem thông báo bị gỡ. */
  dismissRemovalNotice(): void {
    this.db.run(
      'UPDATE family_members SET notice_seen_at=? WHERE user_id=? AND removed_at IS NOT NULL AND notice_seen_at IS NULL',
      [this.nowIso(), this.userId],
    );
  }
}
