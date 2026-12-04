/** Mục đích: Hồ sơ — lối vào quản lý tài khoản, bật/tắt khóa sinh trắc (theo cờ cấu hình), đăng xuất. Phụ thuộc: AppRuntime. */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React from 'react';
import { Switch, View } from 'react-native';
import { Button, Card, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function Profile() {
  const rt = useRouter();
  const { cfg, biometricEnabled, setBiometric, signOut } = useRuntime();
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('profile.title')}
      </T>
      <Button kind="secondary" label={t('profile.accounts')} onPress={() => rt.push('/accounts')} />
      <Button kind="secondary" label={t('profile.rates')} onPress={() => rt.push('/rates')} />
      {cfg.featureFlags.biometricLogin && (
        <Card
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: 56,
          }}
        >
          <T>{t('auth.biometric')}</T>
          <View style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
            <Switch
              accessibilityLabel={t('auth.biometric')}
              value={biometricEnabled}
              onValueChange={(v) => void setBiometric(v)}
            />
          </View>
        </Card>
      )}
      <Button kind="danger" label={t('auth.logout')} onPress={() => void signOut()} />
    </Screen>
  );
}
