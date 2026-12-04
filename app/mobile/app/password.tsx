/**
 * Mục đích: đổi mật khẩu — xác nhận mật khẩu hiện tại, kiểm tra mật khẩu mới theo chính sách cấu hình.
 * Quy tắc: 4.9 / D-11 (chính sách mật khẩu từ cấu hình); không lộ chi tiết khi sai mật khẩu hiện tại.
 * Phụ thuộc: AuthService (qua runtime), ui.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { DomainError } from '@pfm/domain';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Button, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

/** Lỗi đổi mật khẩu → khóa chuỗi: sai mật khẩu hiện tại, mật khẩu mới yếu, hoặc lỗi chung. */
function errorKey(e: unknown): MessageKey {
  if (e instanceof DomainError) {
    if (e.code === 'permission_denied') return 'password.error.current';
    if (e.message.includes('weak_password')) return 'auth.error.weak';
  }
  return 'state.error.title';
}

export default function ChangePassword() {
  const router = useRouter();
  const { auth, userId } = useRuntime();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [err, setErr] = useState<MessageKey>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const save = async () => {
    if (!userId) return;
    if (next !== again) return setErr('password.error.mismatch');
    setBusy(true);
    try {
      await auth.changePassword(userId, cur, next);
      setErr(undefined);
      setDone(true);
      setCur('');
      setNext('');
      setAgain('');
    } catch (e) {
      setErr(errorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('settings.change_password')}
      </T>
      <Field label={t('password.current')} value={cur} onChangeText={setCur} secureTextEntry autoCapitalize="none" />
      <Field
        label={t('password.new')}
        value={next}
        onChangeText={setNext}
        secureTextEntry
        autoCapitalize="none"
        help={t('auth.password.help')}
      />
      <Field
        label={t('password.again')}
        value={again}
        onChangeText={setAgain}
        secureTextEntry
        autoCapitalize="none"
        error={err === 'password.error.mismatch' ? err : undefined}
      />
      {err && err !== 'password.error.mismatch' && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      {done && (
        <T v="secondary" color="success" accessibilityLiveRegion="polite">
          {t('password.done')}
        </T>
      )}
      <Button label={t('common.save')} loading={busy} onPress={() => void save()} />
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
