/**
 * Mục đích: đăng nhập email + mật khẩu. Quy tắc: 4.9 — sai email/mật khẩu cùng một thông báo.
 * Phụ thuộc: AppRuntime (AuthService), ui, i18n.
 */
import { t } from '@pfm/i18n';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { authErrorKey } from '@/logic/authErrors';
import { Button, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function Login() {
  const rt = useRuntime();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await rt.signIn(await rt.auth.login(email, pw));
    } catch (e) {
      setErr(authErrorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('auth.login.title')}
      </T>
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
      />
      <Field
        label={t('auth.password')}
        value={pw}
        onChangeText={setPw}
        secureTextEntry
        autoComplete="password"
        textContentType="password"
        error={err}
      />
      <Button
        label={t('auth.login.cta')}
        onPress={submit}
        loading={busy}
        disabled={!email || !pw}
      />
      <Link
        href="/(auth)/register"
        accessibilityRole="link"
        style={{ minHeight: 44, textAlignVertical: 'center' }}
      >
        <T v="secondary" color="primary">
          {t('auth.to_register')}
        </T>
      </Link>
    </Screen>
  );
}
