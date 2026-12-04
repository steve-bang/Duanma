/**
 * Mục đích: Cài đặt — giao diện (theo hệ thống/sáng/tối) và lối vào đổi mật khẩu.
 * Quy tắc: canvas 14.x; tùy chọn lưu bền vững, áp dụng ngay.
 * Phụ thuộc: theme/preference, logic/themePref, ui.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React from 'react';
import { THEME_PREFS } from '@/logic/themePref';
import { Button, Card, Choice, Screen, T } from '@/components/ui';
import { setThemePref, useThemePref } from '@/theme/preference';

export default function Settings() {
  const router = useRouter();
  const pref = useThemePref();
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('settings.title')}
      </T>
      <Card style={{ gap: 8 }}>
        <T v="sectionTitle" accessibilityRole="header">
          {t('settings.display')}
        </T>
        <Choice
          value={pref}
          onChange={(p) => void setThemePref(p)}
          label={t('settings.theme')}
          options={THEME_PREFS.map((p) => ({
            value: p,
            label: t(`settings.theme.${p}` as MessageKey),
          }))}
        />
      </Card>
      <Button
        kind="secondary"
        label={t('settings.change_password')}
        onPress={() => router.push('/password')}
      />
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
