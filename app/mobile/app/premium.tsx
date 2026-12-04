/**
 * Mục đích: màn Gói của tôi — so sánh gói, mức sử dụng, thông báo chế độ thử nghiệm (chưa thanh toán thật).
 * Quy tắc: giới hạn gói đọc từ cấu hình (REC-BR-009, FAM-BR-011); chạm giới hạn thì chặn tạo mới, không xóa dữ liệu.
 * Phụ thuộc: useData, logic/premiumVm, ui.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React from 'react';
import { planColumns, planUsage } from '@/logic/premiumVm';
import { Button, Card, ProgressBar, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Premium() {
  const router = useRouter();
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('premium.title')}
      </T>
      {planColumns(cfg).map((c) => (
        <Card key={c.id} style={{ gap: 4 }}>
          <T v="sectionTitle" accessibilityRole="header">
            {t(`premium.plan.${c.id}` as MessageKey)}
            {c.current ? ` · ${t('premium.current')}` : ''}
          </T>
          <T v="secondary">
            {t('premium.limit.rules')}: {c.limits.maxRecurringRules}
          </T>
          <T v="secondary">
            {t('premium.limit.members')}: {c.limits.maxFamilyMembers}
          </T>
        </Card>
      ))}
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const u = planUsage(cfg, d.rules);
          return (
            <Card style={{ gap: 8 }}>
              <T>
                {t('premium.usage.rules')}: {u.rulesUsed}/{u.rulesMax}
              </T>
              <ProgressBar pct={(u.rulesUsed / Math.max(1, u.rulesMax)) * 100} />
              {u.rulesAtLimit && (
                <T v="secondary" color="error" accessibilityLiveRegion="polite">
                  {t('premium.at_limit')}
                </T>
              )}
            </Card>
          );
        }}
      </StateView>
      {cfg.featureFlags.premiumMock && (
        <T v="caption" color="inkTertiary">
          {t('premium.mock_note')}
        </T>
      )}
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
