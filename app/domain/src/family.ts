/**
 * Mục đích: nhóm gia đình — quyền theo vai trò, lời mời có hạn, giới hạn thành viên, chia sẻ tài khoản.
 * Quy tắc liên quan: FAM-BR-001..011.
 * Phụ thuộc: @pfm/config (bảng quyền, TTL lời mời, giới hạn gói), ./errors, ./types.
 */
import type { AppConfig, FamilyAction, FamilyRole, PlanId } from '@pfm/config';
import { DomainError } from './errors';
import type { ID, Txn } from './types';

export type InviteStatus = 'pending' | 'expired' | 'accepted' | 'declined';
export interface Invite {
  id: ID;
  groupId: ID;
  email: string;
  role: Exclude<FamilyRole, 'owner'>;
  createdAt: string;
  expiresAt: string;
  status: InviteStatus;
  /** Mã ngắn để chia sẻ lời mời (tùy chọn; chỉ lời mời gửi từ phiên bản có mã). */
  code?: string;
}
export interface Member {
  userId: ID;
  role: FamilyRole;
}

/** Vai trò có quyền thực hiện hành động không (bảng quyền là cấu hình, FAM-BR-003). */
export function can(role: FamilyRole, action: FamilyAction, cfg: AppConfig): boolean {
  return cfg.rolePermissions[role].includes(action);
}

/** Ném lỗi nếu không có quyền; UI hiển thị disabled kèm lý do thay vì ẩn (FAM-BR-009). */
export function assertCan(role: FamilyRole, action: FamilyAction, cfg: AppConfig): void {
  if (!can(role, action, cfg)) throw new DomainError('permission_denied');
}

/** Thành viên chỉ sửa giao dịch của mình; chủ nhóm sửa được mọi giao dịch (FAM-BR-006). */
export function canEditTxn(role: FamilyRole, userId: ID, t: Txn, cfg: AppConfig): boolean {
  if (can(role, 'edit_any_txn', cfg)) return true;
  return can(role, 'edit_own_txn', cfg) && t.createdBy === userId;
}

/** Tạo lời mời với hạn dùng theo cấu hình (FAM-BR-002). */
export function createInvite(
  id: ID,
  groupId: ID,
  email: string,
  role: Invite['role'],
  now: Date,
  cfg: AppConfig,
): Invite {
  const exp = new Date(now.getTime() + cfg.inviteTtlDays * 86_400_000);
  return {
    id,
    groupId,
    email,
    role,
    createdAt: now.toISOString(),
    expiresAt: exp.toISOString(),
    status: 'pending',
  };
}

/** Trạng thái hiệu lực: lời mời chờ nhưng quá hạn được coi là hết hạn. */
export function effectiveStatus(i: Invite, now: Date): InviteStatus {
  return i.status === 'pending' && now.toISOString() > i.expiresAt ? 'expired' : i.status;
}

/** Chấp nhận lời mời: phải còn hiệu lực và nhóm chưa đầy theo gói (FAM-BR-011). */
export function acceptInvite(
  i: Invite,
  members: Member[],
  plan: PlanId,
  now: Date,
  cfg: AppConfig,
): Invite {
  if (effectiveStatus(i, now) !== 'pending') throw new DomainError('invalid_input', 'invite');
  if (members.length >= cfg.plans[plan].maxFamilyMembers) throw new DomainError('limit_reached');
  return { ...i, status: 'accepted' };
}

/** Từ chối lời mời đang chờ. */
export function declineInvite(i: Invite, now: Date): Invite {
  if (effectiveStatus(i, now) !== 'pending') throw new DomainError('invalid_input', 'invite');
  return { ...i, status: 'declined' };
}

/** Mỗi nhóm có đúng một Chủ nhóm (FAM-BR-012 theo bảng ràng buộc dữ liệu). */
export function assertSingleOwner(members: Member[]): void {
  if (members.filter((m) => m.role === 'owner').length !== 1)
    throw new DomainError('invalid_input', 'exactly one owner');
}

/** Chỉ tài khoản được chia sẻ cho nhóm mới hiển thị cho thành viên; dữ liệu cá nhân khác không bao giờ (FAM-BR-004). */
export function visibleAccountIds(ownIds: ID[], sharedToUser: ID[]): ID[] {
  return [...new Set([...ownIds, ...sharedToUser])];
}
