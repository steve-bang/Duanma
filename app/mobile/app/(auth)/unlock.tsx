/** Mục đích: mở khóa bằng Face ID/vân tay khi mở lại app; có lối thoát đăng xuất. Phụ thuộc: AppRuntime. */
import { t } from '@pfm/i18n';
import React, { useEffect } from 'react';
import { Button, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function Unlock() {
  const rt = useRuntime();
  useEffect(() => {
    void rt.unlock();
  }, []);
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('auth.biometric')}
      </T>
      <Button label={t('auth.biometric')} onPress={() => void rt.unlock()} />
      <Button kind="secondary" label={t('auth.logout')} onPress={() => void rt.signOut()} />
    </Screen>
  );
}
