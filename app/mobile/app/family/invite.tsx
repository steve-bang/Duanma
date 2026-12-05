/**
 * Mục đích: mời thành viên (FAM-02) — email, vai trò (thẻ chọn), danh sách lời mời đã gửi kèm thu hồi.
 * Quy tắc: FAM-BR-002/003/011 (giới hạn gói, vai trò mời được là Thành viên/Chỉ xem); nút disabled kèm lý do (FAM-BR-009).
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { RoleTag } from '@/components/familyUi';
import { domainErrorKey } from '@/logic/authErrors';
import { familyActions, inviteDaysLeft, slotsLeft } from '@/logic/familyVm';
import { Button, Card, Field, OptionCards, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function FamilyInvite() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, family, bump } = useRuntime();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'viewer'>('member');
  const [err, setErr] = useState<MessageKey>();
  const v = family?.view() ?? null;
  if (!v) return null;
  const sent = v.invites.filter((i) => i.status === 'pending' || i.status === 'expired');
  const pending = sent.filter((i) => i.status === 'pending').length;
  const act = familyActions(v.myRole, slotsLeft(cfg, v.members.length, pending), cfg);
  const run = (f: () => void) => {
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
  return (
    <Screen>
      <PageHeader title={t('family.invite.title')} onBack={() => router.back()} />
      <Field label={t('family.invite.email')} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      <T v="label">{t('family.invite.role')}</T>
      <OptionCards
        label={t('family.invite.role')}
        value={role}
        onChange={setRole}
        options={[
          { value: 'member', title: t('family.role.member'), hint: t('family.role.member.hint') },
          { value: 'viewer', title: t('family.role.viewer'), hint: t('family.role.viewer.hint') },
        ]}
      />
      {sent.length > 0 && (
        <>
          <T v="secondary" color="inkSecondary" accessibilityRole="header">
            {t('family.invites')}
          </T>
          <Card style={{ padding: 0 }}>
            {sent.map((i, k) => (
              <View key={i.id} style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, minHeight: 60, paddingHorizontal: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{i.email}</T>
                  <T v="caption" color="inkTertiary">
                    {t(`family.role.${i.role}` as MessageKey)}
                    {i.status === 'pending' ? ` · ${tf('family.invite.days_left', { n: inviteDaysLeft(i.expiresAt, Date.now()) })}` : ` · ${t('family.invite.status.expired')}`}
                    {i.code ? ` · ${tf('family.invite.code', { code: i.code })}` : ''}
                  </T>
                </View>
                <RoleTag text={i.status === 'pending' ? t('family.invite.status.pending') : t('family.invite.expired_short')} tone={i.status === 'pending' ? 'warning' : 'error'} />
                {act.invite.reason !== 'family.reason.no_permission' &&
                  (i.status === 'pending' ? (
                    <Button kind="secondary" label={t('family.invite.revoke')} onPress={() => run(() => family?.revokeInvite(i.id))} />
                  ) : (
                    <Button kind="secondary" label={t('family.invite.resend')} onPress={() => run(() => family?.resendInvite(i.id))} />
                  ))}
              </View>
            ))}
          </Card>
        </>
      )}
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      <Button
        label={t('family.invite.send')}
        disabled={!act.invite.enabled}
        onPress={() => {
          if (run(() => family?.invite(email, role))) setEmail('');
        }}
      />
      {!act.invite.enabled && act.invite.reason && (
        <T v="caption" color="inkTertiary">
          {t(act.invite.reason)}
        </T>
      )}
    </Screen>
  );
}
