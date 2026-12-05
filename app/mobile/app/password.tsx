/**
 * Mục đích: đổi mật khẩu (SET-04) — xác nhận mật khẩu hiện tại, mật khẩu mới theo chính sách cấu hình, nút chỉ bật khi đủ điều kiện.
 * Quy tắc: 4.9 / D-11 (chính sách từ cấu hình `passwordMinLength`); không lộ chi tiết khi sai mật khẩu hiện tại.
 * Phụ thuộc: AuthService (qua runtime), ui.
 */
import { t, tf, type MessageKey } from '@pfm/i18n';
import { reauthErrorKey } from '@/logic/authErrors';
import { useRouter } from 'expo-router';
import { Info } from 'lucide-react-native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, PageHeader, PasswordField, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function ChangePassword() {
  const router = useRouter();
  const th = useTheme();
  const { auth, userId, cfg, bump } = useRuntime();
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [err, setErr] = useState<MessageKey>();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const mismatch = again.length > 0 && next !== again;
  const ready = cur.length > 0 && next.length >= cfg.passwordMinLength && next === again;
  const save = async () => {
    if (!userId || !ready) return;
    setBusy(true);
    try {
      await auth.changePassword(userId, cur, next);
      setErr(undefined);
      setDone(true);
      setCur('');
      setNext('');
      setAgain('');
      bump();
    } catch (e) {
      setErr(reauthErrorKey(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen>
      <PageHeader title={t('settings.change_password')} onBack={() => router.back()} />
      <View style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.primaryTint }}>
        <Info size={18} color={th.c.primary} />
        <T v="secondary" style={{ flex: 1 }}>{t('password.intro')}</T>
      </View>
      <PasswordField label={t('password.current')} value={cur} onChangeText={(v) => { setCur(v); setDone(false); }} />
      <PasswordField label={t('password.new')} value={next} onChangeText={setNext} placeholder={tf('password.min_hint', { n: cfg.passwordMinLength })} help={t('auth.password.help')} />
      <PasswordField label={t('password.again')} value={again} onChangeText={setAgain} error={mismatch ? 'password.error.mismatch' : undefined} />
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(err)}</T>
      )}
      {done && (
        <T v="secondary" color="success" accessibilityLiveRegion="polite">{t('password.done')}</T>
      )}
      <Button label={t('password.submit')} loading={busy} disabled={!ready} onPress={() => void save()} />
    </Screen>
  );
}
