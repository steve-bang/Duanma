/**
 * Mục đích: xóa (vô hiệu hóa) tài khoản người dùng sau khi nhập lại mật khẩu; dữ liệu không bị xóa cứng.
 * Quy tắc: GBR (không xóa cứng), FAM-BR-012 (chủ nhóm phải chuyển quyền trước). Phụ thuộc: AuthService qua runtime.
 */
import { t, tf, type MessageKey } from '@pfm/i18n';
import { Trash2, UserPlus, Users } from 'lucide-react-native';
import { SettingsGroup, SettingsRow } from '@/components/settingsRows';
import { reauthErrorKey } from '@/logic/authErrors';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Field, PageHeader, Screen, T } from '@/components/ui';
import { useTheme } from '@/theme';
import { useRuntime } from '@/runtime/AppRuntime';

/** Lỗi xóa tài khoản → khóa chuỗi: chủ nhóm cần chuyển quyền, sai mật khẩu, hoặc lỗi chung. */
export default function DeleteAccount() {
  const router = useRouter();
  const th = useTheme();
  const { auth, userId, signOut, family } = useRuntime();
  const ownerOf = (() => {
    try {
      const v = family?.view();
      return v && v.myRole === 'owner' ? v.group.name : null;
    } catch {
      return null;
    }
  })();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<MessageKey>();
  const [busy, setBusy] = useState(false);
  const run = async () => {
    if (!userId) return;
    setBusy(true);
    try {
      await auth.deleteAccount(userId, pw);
      await signOut();
    } catch (e) {
      setErr(reauthErrorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <PageHeader title={t('delete.title')} onBack={() => router.back()} />
      {ownerOf && (
        <>
          <Card accessibilityRole="alert" style={{ flexDirection: 'row', gap: th.s.ssm, backgroundColor: th.c.errorTint, borderColor: th.c.error }}>
            <Users size={18} color={th.c.error} />
            <T v="secondary" color="error" style={{ flex: 1 }}>
              {tf('family.owner_block', { name: ownerOf })}
            </T>
          </Card>
          <SettingsGroup title="">
            <SettingsRow icon={UserPlus} title={t('family.transfer.title')} subtitle={t('family.transfer.hint_row')} onPress={() => router.push('/family/transfer')} />
            <SettingsRow icon={Trash2} danger title={t('family.disband')} subtitle={t('family.disband.hint_row')} onPress={() => router.push('/family')} />
          </SettingsGroup>
          <T v="caption" color="inkTertiary">
            {t('family.owner_block_note')}
          </T>
        </>
      )}
      <T v="secondary" color="inkSecondary">
        {t('delete.body')}
      </T>
      <Field label={t('password.current')} value={pw} onChangeText={setPw} secureTextEntry autoCapitalize="none" />
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      <Button
        kind="danger"
        label={t('delete.action')}
        loading={busy}
        disabled={!!ownerOf}
        onPress={() =>
          Alert.alert(t('delete.confirm'), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('delete.action'), style: 'destructive', onPress: () => void run() },
          ])
        }
      />
    </Screen>
  );
}
