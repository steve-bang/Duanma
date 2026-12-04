/**
 * Mục đích: quên và đặt lại mật khẩu theo ba bước trong một màn — email (AUTH-05) → mã xác minh (AUTH-04) → mật khẩu mới (AUTH-06).
 * Quy tắc liên quan: AUTH-BR-004 (quy tắc mật khẩu, khác mật khẩu gần đây), AUTH-BR-009 (không lộ email có tồn tại);
 * mã có hạn dùng, chờ gửi lại và giới hạn số lần nhập sai (cấu hình `passwordReset`); lỗi hiện đúng trường gây lỗi.
 * Ghi chú: kênh gửi mã chọn theo cấu hình `passwordReset.delivery` (phát triển hiện mã ngay trên máy, production gửi qua dịch vụ email/OTP, xem D-59).
 * Phụ thuộc: AppRuntime (AuthService), ui, i18n, logic/resetFlow, runtime/useCountdown.
 */
import { t, tf, type MessageKey } from '@pfm/i18n';
import { Link, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { authErrorKey } from '@/logic/authErrors';
import {
  formatMmSs,
  maskEmail,
  passwordRules,
  resetErrorTarget,
  rulesPass,
  type ErrorTarget,
  type ResetPhase,
} from '@/logic/resetFlow';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useCountdown } from '@/runtime/useCountdown';

export default function Forgot() {
  const { auth, cfg } = useRuntime();
  const router = useRouter();
  const pr = cfg.passwordReset;
  const [phase, setPhase] = useState<ResetPhase>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [expires, setExpires] = useState<string>();
  const [resendAt, setResendAt] = useState<string>();
  const [devCode, setDevCode] = useState<string>();
  const [err, setErr] = useState<{ key: MessageKey; target: ErrorTarget }>();
  const [recentFor, setRecentFor] = useState<string>();
  const [busy, setBusy] = useState(false);
  const validLeft = useCountdown(expires);
  const resendLeft = useCountdown(resendAt);

  const fail = (e: unknown, force?: ErrorTarget) => {
    const key = authErrorKey(e);
    setErr({ key, target: force ?? resetErrorTarget(key) });
    return key;
  };
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErr(undefined);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  };

  const send = () =>
    run(async () => {
      try {
        const r = await auth.requestPasswordReset(email);
        setExpires(r.expiresAt);
        setResendAt(new Date(Date.now() + pr.resendSeconds * 1000).toISOString());
        setDevCode(r.code || undefined); // chỉ có giá trị ở chế độ `local` (phát triển)
        setCode('');
        setPhase('code');
      } catch (e) {
        fail(e);
      }
    });
  const verify = () =>
    run(async () => {
      try {
        await auth.verifyPasswordResetCode(email, code);
        setPhase('password');
      } catch (e) {
        fail(e);
      }
    });
  const confirm = () =>
    run(async () => {
      if (pw !== pw2) return void setErr({ key: 'auth.error.mismatch', target: 'confirm' });
      try {
        await auth.confirmPasswordReset(email, code, pw);
        Alert.alert(t('auth.reset.done'));
        router.replace('/(auth)/login');
      } catch (e) {
        const key = fail(e);
        if (key === 'auth.error.recent') setRecentFor(pw);
      }
    });
  const changeEmail = () => {
    setPhase('email');
    setErr(undefined);
    setCode('');
    setExpires(undefined);
    setDevCode(undefined);
  };

  const rules = passwordRules(pw, cfg.passwordMinLength, recentFor === pw);
  const expired = phase === 'password' && validLeft === 0;
  const fieldErr = (target: ErrorTarget) => (err?.target === target ? err.key : undefined);
  const banner =
    err?.target === 'banner' ? err.key : expired ? ('auth.error.code_expired' as MessageKey) : undefined;
  const mark = { ok: '✓', todo: '○', fail: '✕' } as const;

  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {phase === 'email' ? t('auth.forgot.title') : phase === 'code' ? t('auth.verify.title') : t('auth.reset.title')}
      </T>

      {phase === 'email' && (
        <>
          <T color="inkSecondary">{t('auth.forgot.body')}</T>
          <Field
            label={t('auth.email')}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />
        </>
      )}

      {phase === 'code' && (
        <>
          <T color="inkSecondary">
            {tf('auth.verify.body', { n: pr.codeLength, email: maskEmail(email) })}
          </T>
          {devCode ? (
            <Card accessibilityRole="alert">
              <T v="label" color="inkSecondary">{t('auth.reset.local_code')}</T>
              <T v="sectionTitle" selectable>{devCode}</T>
            </Card>
          ) : null}
          <Field
            label={t('auth.reset.code')}
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={pr.codeLength}
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            error={fieldErr('code')}
          />
        </>
      )}

      {phase === 'password' && (
        <>
          <T color="inkSecondary" accessibilityLiveRegion="polite">
            {validLeft > 0 ? tf('auth.reset.valid_for', { time: formatMmSs(validLeft) }) : ''}
          </T>
          <Field
            label={t('auth.reset.new_password')}
            value={pw}
            onChangeText={setPw}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={fieldErr('password')}
          />
          <View accessibilityLabel={t('auth.reset.new_password')} style={{ gap: 4 }}>
            {rules.map((r) => {
              const label =
                r.key === 'length' ? tf('auth.rule.length', { n: cfg.passwordMinLength }) : t(`auth.rule.${r.key}` as MessageKey);
              return (
                <T
                  key={r.key}
                  v="secondary"
                  color={r.status === 'ok' ? 'income' : r.status === 'fail' ? 'error' : 'inkSecondary'}
                  accessibilityLabel={`${label}: ${t(`auth.rule.${r.status}` as MessageKey)}`}
                >
                  {`${mark[r.status]} ${label}`}
                </T>
              );
            })}
          </View>
          <Field
            label={t('auth.reset.confirm_password')}
            value={pw2}
            onChangeText={setPw2}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            error={fieldErr('confirm')}
          />
        </>
      )}

      {banner ? (
        <T v="secondary" color="error" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(banner)}
        </T>
      ) : null}

      {phase === 'email' && <Button label={t('auth.reset.send')} onPress={send} loading={busy} disabled={!email} />}
      {phase === 'code' && (
        <>
          <Button
            label={t('auth.verify.cta')}
            onPress={verify}
            loading={busy}
            disabled={code.length !== pr.codeLength}
          />
          <Button
            kind="secondary"
            label={resendLeft > 0 ? tf('auth.verify.resend_in', { time: formatMmSs(resendLeft) }) : t('auth.reset.resend')}
            onPress={send}
            disabled={busy || resendLeft > 0}
          />
          <Button kind="secondary" label={t('auth.verify.change_email')} onPress={changeEmail} disabled={busy} />
        </>
      )}
      {phase === 'password' && (
        <>
          <Button
            label={t('auth.reset.cta')}
            onPress={confirm}
            loading={busy}
            disabled={expired || !rulesPass(rules.filter((r) => r.key !== 'recent')) || !pw2}
          />
          {(expired || err?.key === 'auth.error.too_many' || err?.key === 'auth.error.code_expired') && (
            <Button kind="secondary" label={t('auth.reset.resend')} onPress={() => setPhase('code')} />
          )}
        </>
      )}

      <Link href="/(auth)/login" accessibilityRole="link" style={{ minHeight: 44, textAlignVertical: 'center' }}>
        <T v="secondary" color="primary">
          {t('auth.reset.back')}
        </T>
      </Link>
    </Screen>
  );
}
