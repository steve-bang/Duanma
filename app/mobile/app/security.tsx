/**
 * Mục đích: Bảo mật (SET-03) — Đổi mật khẩu (kèm lần đổi gần nhất), Khóa ứng dụng (mở bằng sinh trắc).
 * Quy tắc: AUTH-BR-007/013; công tắc sinh trắc theo cờ cấu hình `featureFlags.biometricLogin`.
 * Chưa có: Thiết bị và phiên đăng nhập (cần máy chủ), nên không hiển thị.
 * Phụ thuộc: AuthService.passwordLastChanged, AppRuntime, components/settingsRows.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { KeyRound, Lock } from 'lucide-react-native';
import React from 'react';
import { Switch, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/settingsRows';
import { formatDate } from '@/logic/format';
import { PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function Security() {
  const router = useRouter();
  const { auth, userId, cfg, biometricEnabled, setBiometric } = useRuntime();
  const changed = userId ? auth.passwordLastChanged(userId) : null;
  return (
    <Screen>
      <PageHeader title={t('security.title')} onBack={() => router.back()} />
      <SettingsGroup title="">
        <SettingsRow
          icon={KeyRound}
          title={t('security.change_password')}
          subtitle={changed ? tf('security.last_changed', { date: formatDate(changed.slice(0, 10)) }) : t('security.never_changed')}
          onPress={() => router.push('/password')}
        />
        {cfg.featureFlags.biometricLogin && (
          <SettingsRow
            icon={Lock}
            title={t('security.app_lock')}
            subtitle={biometricEnabled ? t('security.app_lock_on') : t('security.app_lock_off')}
            right={
              <View style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
                <Switch accessibilityLabel={t('security.app_lock')} value={biometricEnabled} onValueChange={(v) => void setBiometric(v)} />
              </View>
            }
          />
        )}
      </SettingsGroup>
      <T v="caption" color="inkTertiary">{t('security.note')}</T>
    </Screen>
  );
}
