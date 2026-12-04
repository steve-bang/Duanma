/**
 * Mục đích: xóa (vô hiệu hóa) tài khoản người dùng sau khi nhập lại mật khẩu; dữ liệu không bị xóa cứng.
 * Quy tắc: GBR (không xóa cứng), FAM-BR-012 (chủ nhóm phải chuyển quyền trước). Phụ thuộc: AuthService qua runtime.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { DomainError } from '@pfm/domain';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

/** Lỗi xóa tài khoản → khóa chuỗi: chủ nhóm cần chuyển quyền, sai mật khẩu, hoặc lỗi chung. */
function errorKey(e: unknown): MessageKey {
  if (e instanceof DomainError && e.code === 'permission_denied')
    return e.message.includes('owner_transfer') ? 'delete.error.owner' : 'password.error.current';
  return 'state.error.title';
}

export default function DeleteAccount() {
  const router = useRouter();
  const { auth, userId, signOut } = useRuntime();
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
      setErr(errorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('delete.title')}
      </T>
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
        onPress={() =>
          Alert.alert(t('delete.confirm'), undefined, [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('delete.action'), style: 'destructive', onPress: () => void run() },
          ])
        }
      />
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
