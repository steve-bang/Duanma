/**
 * Mục đích: quyền của một thành viên (FAM-05) — đổi vai trò Thành viên/Chỉ xem, gỡ khỏi nhóm (FAM-10b).
 * Quy tắc: FAM-BR-003 (chỉ vai trò có quyền), FAM-BR-007 (gỡ: dữ liệu cá nhân giữ nguyên), FAM-BR-012 (không đổi vai trò Chủ nhóm).
 * Chưa làm: công tắc quyền chi tiết (xem/thêm/sửa giao dịch của người khác) — quyền hiện theo vai trò từ cấu hình.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Avatar, ConfirmDialog, ToggleRow } from '@/components/familyUi';
import { domainErrorKey } from '@/logic/authErrors';
import { familyActions, memberInitial, slotsLeft } from '@/logic/familyVm';
import { Button, Card, OptionCards, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function FamilyMember() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, family, bump } = useRuntime();
  const v = family?.view() ?? null;
  const m = v?.members.find((x) => x.userId === id);
  const [role, setRole] = useState<'member' | 'viewer' | undefined>();
  const [viewShared, setViewShared] = useState<boolean | undefined>();
  const [dlg, setDlg] = useState(false);
  const [err, setErr] = useState<MessageKey>();
  if (!v || !m || m.role === 'owner') return null;
  const act = familyActions(v.myRole, slotsLeft(cfg, v.members.length, 0), cfg);
  const current = role ?? (m.role as 'member' | 'viewer');
  const name = m.name;
  const canView = viewShared ?? m.canViewShared;
  const run = (f: () => void) => {
    try {
      f();
      bump();
      router.back();
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={tf('family.member.title', { name })} onBack={() => router.back()} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12 }}>
        <Avatar initial={memberInitial(m.name)} seed={1} />
        <View style={{ flex: 1 }}>
          <T>{name}</T>
          <T v="caption" color="inkTertiary">
            {m.email}
          </T>
        </View>
      </View>
      <T v="label">{t('family.invite.role')}</T>
      <OptionCards
        label={t('family.invite.role')}
        value={current}
        onChange={setRole}
        options={[
          { value: 'member', title: t('family.role.member'), hint: t('family.role.member.hint') },
          { value: 'viewer', title: t('family.role.viewer'), hint: t('family.role.viewer.hint') },
        ]}
      />
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      <Card style={{ padding: 0 }}>
        <ToggleRow title={t('family.perm.view')} hint={t('family.perm.view_hint')} value={canView} onChange={setViewShared} disabled={!act.manageMembers.enabled} />
        <View style={{ borderTopWidth: 1, borderTopColor: th.c.hairline }}>
          <ToggleRow title={t('family.perm.add')} hint={t('family.perm.add_hint')} value={current === 'member'} disabled />
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: th.c.hairline }}>
          <ToggleRow title={t('family.perm.edit_others')} hint={t('family.perm.edit_others_hint')} value={false} locked />
        </View>
      </Card>
      <Button
        label={t('family.member.save')}
        disabled={!act.manageMembers.enabled}
        onPress={() =>
          run(() => {
            family?.changeRole(m.userId, current);
            family?.setMemberPermissions(m.userId, { viewShared: canView });
          })
        }
      />
      <Button kind="danger" label={t('family.remove')} disabled={!act.manageMembers.enabled} onPress={() => setDlg(true)} />
      {!act.manageMembers.enabled && act.manageMembers.reason && (
        <T v="caption" color="inkTertiary">
          {t(act.manageMembers.reason)}
        </T>
      )}
      <ConfirmDialog
        visible={dlg}
        icon={UserPlus}
        danger
        title={tf('family.remove.title', { name })}
        body={tf('family.remove.body', { name })}
        actionLabel={t('family.remove')}
        onClose={() => setDlg(false)}
        onConfirm={() => {
          setDlg(false);
          run(() => family?.removeMember(m.userId));
        }}
      />
    </Screen>
  );
}
