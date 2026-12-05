/**
 * Mục đích: nhóm gia đình — giới thiệu + tạo nhóm (FAM-01) khi chưa có nhóm; danh sách thành viên, lời mời chờ, tài khoản chia sẻ,
 * rời nhóm / chuyển quyền / giải tán (FAM-04, FAM-10, FAM-15..17) khi đã có nhóm.
 * Quy tắc: FAM-BR-001..013; nút không đủ quyền hiện disabled kèm lý do (FAM-BR-009); quyền và giới hạn từ cấu hình.
 * Phụ thuộc: FamilyService (qua runtime), logic/familyVm, useData (danh sách tài khoản), ui, familyUi.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { ChevronRight, Clock, Landmark, Lock, LogOut, Shield, Target, Trash2, UserPlus, Users, Wallet } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Avatar, ConfirmDialog, RoleTag } from '@/components/familyUi';
import { SettingsGroup, SettingsRow } from '@/components/settingsRows';
import { domainErrorKey } from '@/logic/authErrors';
import { familyActions, inviteDaysLeft, memberInitial, slotsLeft } from '@/logic/familyVm';
import { formatDate } from '@/logic/format';
import { Button, Card, Field, IconButton, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { setViewMode } from '@/runtime/viewModePref';
import { MIN_TOUCH, useTheme } from '@/theme';

const ROLE_TONE = { owner: 'primary', member: 'neutral', viewer: 'warning' } as const;

export default function Family() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, family, bump, userId } = useRuntime();
  const [name, setName] = useState('');
  const [err, setErr] = useState<MessageKey>();
  const [dlg, setDlg] = useState<'leave' | 'leaveOwner' | 'disband' | null>(null);
  /** Chạy thao tác dịch vụ; lỗi nghiệp vụ hiện thành thông báo, thành công làm mới màn. */
  const run = (f: () => void): boolean => {
    try {
      f();
      setErr(undefined);
      bump();
      return true;
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
      return false;
    }
  };
  const v = family?.view() ?? null;
  const received = (family?.myInvites() ?? []).length;

  const notice = !v ? (family?.removalNotice() ?? null) : null;
  if (notice) {
    const gone = notice.reason === 'disbanded';
    return (
      <Screen>
        <PageHeader title={t('family.title')} onBack={() => router.back()} />
        <Card style={{ alignItems: 'center', gap: th.s.ssm, paddingVertical: th.s.s20 }}>
          <View style={{ width: 40, height: 40, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
            <Users size={22} color={th.c.primary} />
          </View>
          <T v="cardTitle" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {tf(gone ? 'family.disbanded.title' : 'family.removed.title', { name: notice.groupName })}
          </T>
          <T v="secondary" color="inkSecondary" style={{ textAlign: 'center' }}>
            {t(gone ? 'family.disbanded.body' : 'family.removed.body')}
          </T>
        </Card>
        <Button
          label={t('family.removed.action')}
          onPress={() => {
            family?.dismissRemovalNotice();
            void setViewMode('personal');
            bump();
          }}
        />
      </Screen>
    );
  }
  if (!v) {
    return (
      <Screen>
        <PageHeader title={t('family.title')} onBack={() => router.back()} />
        <View style={{ alignItems: 'center', gap: th.s.ssm, paddingVertical: th.s.smd }}>
          <View style={{ width: 56, height: 56, borderRadius: th.r.lg, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
            <Users size={28} color={th.c.primary} />
          </View>
          <T v="sectionTitle" accessibilityRole="header" style={{ textAlign: 'center' }}>
            {t('family.intro.title')}
          </T>
          <T color="inkSecondary" style={{ textAlign: 'center' }}>
            {t('family.intro.body')}
          </T>
        </View>
        <SettingsGroup title="">
          <SettingsRow icon={Shield} title={t('family.intro.b1')} subtitle={t('family.intro.b1_hint')} />
          <SettingsRow icon={Lock} title={t('family.intro.b2')} subtitle={t('family.intro.b2_hint')} />
          <SettingsRow icon={LogOut} title={t('family.intro.b3')} subtitle={t('family.intro.b3_hint')} />
        </SettingsGroup>
        <Field label={t('family.create.name')} value={name} onChangeText={setName} />
        <T v="caption" color="inkTertiary">
          {t('family.local_note')}
        </T>
        {err && (
          <T v="secondary" color="error" accessibilityLiveRegion="polite">
            {t(err)}
          </T>
        )}
        <Button label={t('family.create.action')} onPress={() => run(() => family?.createGroup(name)) && setName('')} />
        <Button
          kind="secondary"
          label={received > 0 ? `${t('family.have_invite')} (${received})` : t('family.have_invite')}
          onPress={() => router.push('/family/invites')}
        />
      </Screen>
    );
  }

  const pending = v.invites.filter((i) => i.status === 'pending').length;
  const act = familyActions(v.myRole, slotsLeft(cfg, v.members.length, pending), cfg);
  const waiting = v.invites.filter((i) => i.status === 'pending' || i.status === 'expired');
  const nowMs = Date.now();
  return (
    <Screen>
      <PageHeader
        title={t('family.members')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('family.invite.title')} onPress={() => router.push('/family/invite')}>
            <UserPlus size={22} color={th.c.ink} />
          </IconButton>
        }
      />
      <T v="secondary" color="inkSecondary">
        {tf('family.count', { name: v.group.name, n: v.members.length })}
      </T>
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      <Card style={{ padding: 0 }}>
        {v.members.map((m, i) => {
          const canOpen = m.role !== 'owner' && act.manageMembers.enabled;
          const label = `${m.name}${m.userId === userId ? ` ${t('family.you')}` : ''}`;
          const body = (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 64, paddingHorizontal: th.s.smd }}>
              <Avatar initial={memberInitial(m.name)} seed={i} />
              <View style={{ flex: 1 }}>
                <T numberOfLines={1}>{label}</T>
                <T v="caption" color="inkTertiary" numberOfLines={1}>
                  {tf('family.joined', { date: formatDate(m.joinedAt.slice(0, 10)) })}
                </T>
              </View>
              <RoleTag text={t(`family.role.${m.role}` as MessageKey)} tone={ROLE_TONE[m.role]} />
              {canOpen && <ChevronRight size={18} color={th.c.inkTertiary} />}
            </View>
          );
          return (
            <View key={m.userId} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
              {canOpen ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${label}, ${t(`family.role.${m.role}` as MessageKey)}`}
                  style={{ minHeight: MIN_TOUCH }}
                  onPress={() => router.push({ pathname: '/family/member', params: { id: m.userId } })}
                >
                  {body}
                </Pressable>
              ) : (
                body
              )}
            </View>
          );
        })}
      </Card>

      {waiting.length > 0 && (
        <>
          <T v="secondary" color="inkSecondary" accessibilityRole="header">
            {t('family.pending_title')}
          </T>
          <Card style={{ padding: 0 }}>
            {waiting.map((i, k) => (
              <View
                key={i.id}
                style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 56, paddingHorizontal: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}
              >
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{i.email}</T>
                  <T v="caption" color="inkTertiary">
                    {t(`family.role.${i.role}` as MessageKey)}
                    {i.status === 'pending' ? ` · ${tf('family.invite.days_left', { n: inviteDaysLeft(i.expiresAt, nowMs) })}` : ''}
                  </T>
                </View>
                <RoleTag
                  text={i.status === 'pending' ? t('family.invite.status.pending') : t('family.invite.expired_short')}
                  tone={i.status === 'pending' ? 'warning' : 'error'}
                />
              </View>
            ))}
          </Card>
        </>
      )}
      <T v="caption" color="inkTertiary">
        {t('family.members.note')}
      </T>

      <SettingsGroup title={t('family.hub.title')}>
        <SettingsRow icon={Landmark} title={t('family.shared.title')} subtitle={t('family.shared.hint')} onPress={() => router.push('/family/shared')} />
        <SettingsRow icon={Clock} title={t('family.activity.title')} subtitle={t('family.activity.hint')} onPress={() => router.push('/family/activity')} />
        <SettingsRow icon={Wallet} title={t('family.budget.title')} subtitle={t('family.budget.hint')} onPress={() => router.push('/family/budget')} />
        <SettingsRow icon={Target} title={t('family.goals.title')} subtitle={t('family.goals.hint')} onPress={() => router.push('/family/goals')} />
        <SettingsRow icon={Lock} title={t('family.privacy.title')} subtitle={t('family.privacy.hint')} onPress={() => router.push('/family/privacy')} />
      </SettingsGroup>

      <SettingsGroup title={t('family.title')}>
        {act.transferOwnership.enabled && (
          <SettingsRow icon={UserPlus} title={t('family.transfer.title')} subtitle={t('family.transfer.hint_row')} onPress={() => router.push('/family/transfer')} />
        )}
        {act.disband.enabled && (
          <SettingsRow icon={Trash2} danger title={t('family.disband')} subtitle={t('family.disband.hint_row')} onPress={() => setDlg('disband')} />
        )}
        {v.myRole !== 'owner' && <SettingsRow icon={LogOut} danger title={t('family.leave')} onPress={() => setDlg('leave')} />}
        {v.myRole === 'owner' && <SettingsRow icon={LogOut} title={t('family.leave')} onPress={() => setDlg('leaveOwner')} />}
      </SettingsGroup>

      <ConfirmDialog
        visible={dlg === 'leave'}
        icon={LogOut}
        danger
        title={tf('family.leave.title', { name: v.group.name })}
        body={t('family.leave.body')}
        actionLabel={t('family.leave')}
        onClose={() => setDlg(null)}
        onConfirm={() => {
          setDlg(null);
          run(() => family?.leave());
        }}
      />
      <ConfirmDialog
        visible={dlg === 'leaveOwner'}
        icon={LogOut}
        title={t('family.leave_owner.title')}
        body={t('family.leave_owner.body')}
        actionLabel={t('family.leave_owner.action')}
        onClose={() => setDlg(null)}
        onConfirm={() => {
          setDlg(null);
          router.push('/family/transfer');
        }}
      />
      <ConfirmDialog
        visible={dlg === 'disband'}
        icon={Trash2}
        danger
        title={tf('family.disband.title', { name: v.group.name })}
        body={t('family.disband.body')}
        actionLabel={t('family.disband')}
        onClose={() => setDlg(null)}
        onConfirm={() => {
          setDlg(null);
          run(() => family?.disband());
        }}
      />
    </Screen>
  );
}
