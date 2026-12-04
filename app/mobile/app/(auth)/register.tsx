/**
 * Mục đích: đăng ký email + mật khẩu (chính sách mật khẩu từ cấu hình). Thu thập tối thiểu: chỉ email.
 * Phụ thuộc: AppRuntime (AuthService), ui, i18n.
 */
import { t } from '@pfm/i18n';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { authErrorKey } from '@/logic/authErrors';
import { Button, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

const emailErr = (k: string) => k === 'auth.error.email' || k === 'auth.error.taken';

export default function Register() {
  const rt = useRuntime();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [err, setErr] = useState<ReturnType<typeof authErrorKey>>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await rt.signIn(await rt.auth.register(email, pw));
    } catch (e) {
      setErr(authErrorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('auth.register.title')}
      </T>
      <Field
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
        textContentType="emailAddress"
        error={err && emailErr(err) ? err : undefined}
      />
      <Field
        label={t('auth.password')}
        value={pw}
        onChangeText={setPw}
        secureTextEntry
        textContentType="newPassword"
        help={t('auth.password.help')}
        error={err && !emailErr(err) ? err : undefined}
      />
      <Button
        label={t('auth.register.cta')}
        onPress={submit}
        loading={busy}
        disabled={!email || !pw}
      />
      <Link
        href="/(auth)/login"
        accessibilityRole="link"
        style={{ minHeight: 44, textAlignVertical: 'center' }}
      >
        <T v="secondary" color="primary">
          {t('auth.to_login')}
        </T>
      </Link>
    </Screen>
  );
}
