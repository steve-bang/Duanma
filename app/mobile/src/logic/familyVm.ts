/**
 * Mục đích: quyết định nút nào dùng được theo vai trò (hiện disabled kèm lý do thay vì ẩn) — logic thuần.
 * Quy tắc liên quan: FAM-BR-003 (bảng quyền từ cấu hình), FAM-BR-009 (disabled kèm lý do), FAM-BR-011 (giới hạn gói).
 * Phụ thuộc: @pfm/domain, @pfm/config, @pfm/i18n.
 */
import { currentPlan, type AppConfig, type FamilyRole } from '@pfm/config';
import { can } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';

export interface ActionState {
  enabled: boolean;
  /** Lý do khi không dùng được (khóa chuỗi). */
  reason?: MessageKey;
}
export interface FamilyActions {
  invite: ActionState;
  manageMembers: ActionState;
  transferOwnership: ActionState;
  disband: ActionState;
  leave: ActionState;
  stopSharingOthers: ActionState;
}

const ok: ActionState = { enabled: true };
const deny = (reason: MessageKey): ActionState => ({ enabled: false, reason });

/**
 * Các hành động khả dụng cho một vai trò.
 * @param slotsLeft số chỗ còn lại (giới hạn gói trừ thành viên và lời mời đang chờ); < 1 thì chặn mời
 */
export function familyActions(role: FamilyRole, slotsLeft: number, cfg: AppConfig): FamilyActions {
  const owner = role === 'owner';
  return {
    invite: !can(role, 'invite_member', cfg)
      ? deny('family.reason.no_permission')
      : slotsLeft < 1
        ? deny('family.reason.limit')
        : ok,
    manageMembers: can(role, 'remove_member', cfg) ? ok : deny('family.reason.no_permission'),
    transferOwnership: owner ? ok : deny('family.reason.owner_only'),
    disband: owner ? ok : deny('family.reason.owner_only'),
    leave: owner ? deny('family.reason.owner_cannot_leave') : ok,
    stopSharingOthers: can(role, 'stop_sharing_account', cfg)
      ? ok
      : deny('family.reason.no_permission'),
  };
}

/** Số chỗ còn lại theo gói hiện tại: giới hạn - thành viên - lời mời còn hiệu lực. */
export function slotsLeft(cfg: AppConfig, members: number, pendingInvites: number): number {
  return cfg.plans[currentPlan(cfg)].maxFamilyMembers - members - pendingInvites;
}

/** Tên hiển thị tạm từ email (chưa có hồ sơ tên): phần trước dấu @. */
export function memberName(email: string): string {
  const local = email.split('@')[0] ?? email;
  return local || email;
}
/** Chữ cái trong ảnh đại diện: ký tự đầu của tên hiển thị, viết hoa. */
export function memberInitial(email: string): string {
  return memberName(email).charAt(0).toUpperCase();
}
/** Số ngày còn lại của lời mời (làm tròn lên; không âm). */
export function inviteDaysLeft(expiresAtIso: string, nowMs: number): number {
  const ms = Date.parse(expiresAtIso) - nowMs;
  return ms <= 0 ? 0 : Math.ceil(ms / 86_400_000);
}
/** Ứng viên nhận quyền Chủ nhóm: mọi thành viên đang hoạt động trừ chính mình và Chủ nhóm. */
export function transferCandidates<M extends { userId: string; role: string }>(members: M[], myId: string): M[] {
  return members.filter((m) => m.userId !== myId && m.role !== 'owner');
}
