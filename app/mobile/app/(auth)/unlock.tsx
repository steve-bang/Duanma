/**
 * Mục đích: mở khóa bằng Face ID/vân tay khi mở lại app; dự phòng bằng mật khẩu; có lối thoát đăng xuất.
 * Quy tắc: nhập sai mật khẩu dùng chung bộ đếm khóa tạm với đăng nhập (AUTH-BR-006). Phụ thuộc: AppRuntime, logic/authErrors.
 */
import { t } from '@pfm/i18n';
import React, { useEffect, useState } from 'react';
import { Button, Field, Screen, T } from '@/components/ui';
import { reauthErrorKey } from '@/logic/authErrors';
import { useRuntime } from '@/runtime/AppRuntime';

export default function Unlock() {
  const rt = useRuntime();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<ReturnType<typeof reauthErrorKey>>();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void rt.unlock();
  }, []);
  const byPassword = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await rt.unlockWithPassword(pw);
    } catch (e) {
      setErr(reauthErrorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('auth.biometric')}
      </T>
      <Button label={t('auth.biometric')} onPress={() => void rt.unlock()} />
      <T color="inkSecondary">{t('auth.unlock.password_hint')}</T>
      <Field
        label={t('auth.password')}
        value={pw}
        onChangeText={setPw}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="password"
        textContentType="password"
        error={err}
      />
      <Button
        kind="secondary"
        label={t('auth.unlock.cta')}
        onPress={() => void byPassword()}
        loading={busy}
        disabled={!pw}
      />
      <Button kind="secondary" label={t('auth.logout')} onPress={() => void rt.signOut()} />
    </Screen>
  );
}
