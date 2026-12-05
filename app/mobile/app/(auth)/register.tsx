/**
 * Mục đích: đăng ký email + mật khẩu (chính sách mật khẩu từ cấu hình). Thu thập tối thiểu: chỉ email.
 * Phụ thuộc: AppRuntime (AuthService), ui, i18n.
 */
import { t } from '@pfm/i18n';
import { Link } from 'expo-router';
import React, { useState } from 'react';
import { authErrorKey } from '@/logic/authErrors';
import { canSubmitRegister } from '@/logic/authForm';
import { Button, Checkbox, Field, PasswordField, Screen, T } from '@/components/ui';
import { TermsText } from '@/components/termsText';
import { useRuntime } from '@/runtime/AppRuntime';

const emailErr = (k: string) => k === 'auth.error.email' || k === 'auth.error.taken';

export default function Register() {
  const rt = useRuntime();
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [terms, setTerms] = useState(false);
  const [err, setErr] = useState<ReturnType<typeof authErrorKey>>();
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    setErr(undefined);
    try {
      await rt.signIn(
        await rt.auth.register(email, pw, { displayName: name, termsAccepted: terms }),
      );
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
      <T color="inkSecondary">{t('auth.register.subtitle')}</T>
      <Field
        label={`${t('auth.display_name')} (${t('common.optional').toLowerCase()})`}
        value={name}
        onChangeText={setName}
        placeholder={t('auth.display_name.placeholder')}
        autoComplete="name"
        textContentType="name"
        error={err === 'auth.error.name' ? err : undefined}
      />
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
      <PasswordField
        label={t('auth.password')}
        value={pw}
        onChangeText={setPw}
        textContentType="newPassword"
        help={t('auth.password.help')}
        error={err && !emailErr(err) && err !== 'auth.error.name' && err !== 'auth.error.terms' ? err : undefined}
      />
      <Checkbox
        checked={terms}
        onChange={setTerms}
        label={t('auth.terms.agree').replace('{terms}', t('auth.terms.terms')).replace('{privacy}', t('auth.terms.privacy'))}
      >
        <TermsText template="auth.terms.agree" />
      </Checkbox>
      {err === 'auth.error.terms' ? (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      ) : null}
      <Button
        label={t('auth.register.continue')}
        onPress={submit}
        loading={busy}
        disabled={!canSubmitRegister({ email, password: pw, displayName: name, termsAccepted: terms })}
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
