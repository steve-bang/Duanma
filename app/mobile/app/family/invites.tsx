/**
 * Mục đích: lời mời nhận được (FAM-03) và lời mời hết hạn (FAM-03b) — chấp nhận / từ chối.
 * Quy tắc: FAM-BR-001/002/004 (mỗi người một nhóm; nhóm chỉ thấy tài khoản được chọn); lời mời nhận bằng email đăng nhập (DEVIATIONS D-34).
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Clock, Eye, EyeOff } from 'lucide-react-native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Avatar } from '@/components/familyUi';
import { SettingsGroup, SettingsRow } from '@/components/settingsRows';
import { domainErrorKey } from '@/logic/authErrors';
import { inviteDaysLeft } from '@/logic/familyVm';
import { Button, Card, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function FamilyInvites() {
  const router = useRouter();
  const th = useTheme();
  const { family, bump } = useRuntime();
  const [err, setErr] = useState<MessageKey>();
  const [code, setCode] = useState('');
  const [only, setOnly] = useState<string | undefined>();
  const all = family?.myInvites() ?? [];
  const list = only ? all.filter((i) => i.id === only) : all;
  const find = () => {
    try {
      const f = family?.inviteByCode(code);
      setOnly(f?.id);
      setErr(undefined);
    } catch {
      setOnly(undefined);
      setErr('family.invites.code_bad');
    }
  };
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
      <PageHeader title={t('family.invites.title')} onBack={() => router.back()} />
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      <Field label={t('family.invites.code_field')} value={code} onChangeText={setCode} autoCapitalize="characters" />
      <Button kind="secondary" label={t('family.invites.code_find')} onPress={find} />
      {only && <Button kind="secondary" label={t('family.activity.all')} onPress={() => { setOnly(undefined); setCode(''); }} />}
      {list.length === 0 && <T color="inkSecondary">{t('family.invites.empty')}</T>}
      {list.map((i) =>
        i.status === 'expired' ? (
          <Card key={i.id} style={{ alignItems: 'center', gap: th.s.ssm, paddingVertical: th.s.s20 }}>
            <View style={{ width: 40, height: 40, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
              <Clock size={22} color={th.c.primary} />
            </View>
            <T v="cardTitle" style={{ textAlign: 'center' }}>
              {t('family.invites.expired_title')}
            </T>
            <T v="secondary" color="inkSecondary" style={{ textAlign: 'center' }}>
              {`${i.groupName} · ${t('family.invites.expired_body')}`}
            </T>
          </Card>
        ) : (
          <View key={i.id} style={{ gap: th.s.smd }}>
            <Card style={{ alignItems: 'center', gap: th.s.ssm, paddingVertical: th.s.s20 }}>
              <Avatar initial={i.groupName.charAt(0).toUpperCase()} seed={1} />
              <T v="cardTitle" style={{ textAlign: 'center' }}>
                {tf('family.invites.from', { group: i.groupName })}
              </T>
              <T v="secondary" color="inkSecondary">
                {tf('family.invites.role_line', { role: t(`family.role.${i.role}` as MessageKey) })}
              </T>
              <T v="caption" color="warning">
                {tf('family.invite.days_left', { n: inviteDaysLeft(i.expiresAt, Date.now()) })}
              </T>
            </Card>
            <SettingsGroup title="">
              <SettingsRow icon={Eye} title={t('family.invites.sees')} subtitle={t('family.invites.sees_hint')} />
              <SettingsRow icon={EyeOff} title={t('family.invites.unseen')} subtitle={t('family.invites.unseen_hint')} />
            </SettingsGroup>
            <Button label={t('family.accept.action')} onPress={() => run(() => family?.acceptInvite(i.id)) && router.replace('/family')} />
            <Button kind="secondary" label={t('family.decline')} onPress={() => run(() => family?.declineInvite(i.id))} />
          </View>
        ),
      )}
    </Screen>
  );
}
