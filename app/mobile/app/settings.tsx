/**
 * Mục đích: Cài đặt — giao diện (theo hệ thống/sáng/tối) và lối vào đổi mật khẩu.
 * Quy tắc: canvas 14.x; tùy chọn lưu bền vững, áp dụng ngay.
 * Phụ thuộc: theme/preference, logic/themePref, ui.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Share, Switch, View } from 'react-native';
import { exportUserData } from '@pfm/data';
import { exportFileName, exportText } from '@/logic/exportFile';
import { THEME_PREFS } from '@/logic/themePref';
import { Button, Card, Choice, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { setHideBalances, useHideBalances } from '@/runtime/privacyPref';
import { setThemePref, useThemePref } from '@/theme/preference';

export default function Settings() {
  const router = useRouter();
  const pref = useThemePref();
  const hide = useHideBalances();
  const { repos } = useRuntime();
  const [exportErr, setExportErr] = useState(false);
  /** Xuất dữ liệu cá nhân thành văn bản JSON và mở bảng chia sẻ của hệ thống. */
  const doExport = async () => {
    if (!repos) return;
    try {
      const now = new Date().toISOString();
      await Share.share({ title: exportFileName(now), message: exportText(exportUserData(repos, now)) });
      setExportErr(false);
    } catch {
      setExportErr(true);
    }
  };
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
      <Card style={{ gap: 8 }}>
        <T v="sectionTitle" accessibilityRole="header">
          {t('settings.privacy')}
        </T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 }}>
          <T>{t('settings.hide_balances')}</T>
          <Switch
            accessibilityLabel={t('settings.hide_balances')}
            value={hide}
            onValueChange={(v) => void setHideBalances(v)}
          />
        </View>
      </Card>
      <Button
        kind="secondary"
        label={t('settings.change_password')}
        onPress={() => router.push('/password')}
      />
      <Button kind="secondary" label={t('settings.export')} onPress={() => void doExport()} />
      <Button kind="secondary" label={t('settings.restore')} onPress={() => router.push('/restore')} />
      {exportErr && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t('state.error.title')}
        </T>
      )}
      <Button kind="danger" label={t('delete.title')} onPress={() => router.push('/delete-account')} />
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
