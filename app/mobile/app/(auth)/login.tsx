/**
 * Mục đích: đăng nhập email + mật khẩu (AUTH-03) và trạng thái lỗi/khóa tạm (AUTH-10).
 * Quy tắc liên quan: 4.9 — sai email/mật khẩu cùng một thông báo; AUTH-BR-006 — báo số lần thử còn lại, khóa tạm có giờ mở lại
 * (số lần và số phút lấy từ cấu hình `login`).
 * Phụ thuộc: AppRuntime (AuthService), ui, i18n, logic/resetFlow, runtime/useCountdown.
 */
import { LoginRejected } from '@pfm/data';
import { t, tf } from '@pfm/i18n';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { authErrorKey } from '@/logic/authErrors';
import { formatHhMm } from '@/logic/resetFlow';
import { Button, Field, PasswordField, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useCountdown } from '@/runtime/useCountdown';

export default function Login() {
  const rt = useRuntime();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<string>();
  const [lockedUntil, setLockedUntil] = useState<string>();
  const [busy, setBusy] = useState(false);
  const lockLeft = useCountdown(lockedUntil);
  const locked = !!lockedUntil && lockLeft > 0;
  const submit = async () => {
    setBusy(true);
    setMsg(undefined);
    try {
      await rt.signIn(await rt.auth.login(email, pw));
      setLockedUntil(undefined);
    } catch (e) {
      if (e instanceof LoginRejected) {
        setLockedUntil(e.lockedUntil);
        setMsg(
          e.lockedUntil
            ? tf('auth.error.locked', { time: formatHhMm(e.lockedUntil) })
            : tf('auth.error.invalid_left', { n: e.remainingAttempts }),
        );
      } else setMsg(t(authErrorKey(e)));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('auth.login.title')}
      </T>
      <T color="inkSecondary">{t('auth.login.subtitle')}</T>
      {msg ? (
        <T v="secondary" color="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {msg}
        </T>
      ) : null}
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <PasswordField
        label={t('auth.password')}
        value={pw}
        onChangeText={setPw}
        autoComplete="password"
        textContentType="password"
      />
      <Link
        href="/(auth)/forgot"
        accessibilityRole="link"
        style={{ minHeight: 44, textAlignVertical: 'center', alignSelf: 'flex-end' }}
      >
        <T v="secondary" color="primary">
          {t('auth.forgot')}
        </T>
      </Link>
      {locked ? (
        <>
          <Button label={t('auth.login.reset_cta')} onPress={() => router.push('/(auth)/forgot')} />
          <Button
            kind="secondary"
            label={tf('auth.login.retry_after', { time: formatHhMm(lockedUntil as string) })}
            onPress={() => undefined}
            disabled
          />
        </>
      ) : (
        <Button
          label={t('auth.login.cta')}
          onPress={submit}
          loading={busy}
          disabled={!email || !pw}
        />
      )}
      <Link
        href="/(auth)/register"
        accessibilityRole="link"
        style={{ minHeight: 44, textAlignVertical: 'center' }}
      >
        <T v="secondary" color="primary">
          {t('auth.to_register_short')}
        </T>
      </Link>
    </Screen>
  );
}
