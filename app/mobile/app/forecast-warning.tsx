/**
 * Mục đích: màn Cảnh báo số dư âm (FCS-04) — từng tài khoản có thể âm theo dự báo: số dư hiện tại, khoản đến hạn, số dư dự kiến.
 * Quy tắc: FCS-BR-005 (chỉ cảnh báo tài khoản không cho phép âm), FCS-BR-001 (luôn là ước tính).
 * Phụ thuộc: logic/forecastVm, useData, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { AlertCircle } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { buildForecast, defaultOptions } from '@/logic/forecastVm';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { Button, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function ForecastWarning() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  return (
    <Screen>
      <PageHeader title={t('forecast.warn.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const f = buildForecast(d, { ...defaultOptions(cfg), avgSpend: false }, localToday(new Date()), cfg);
          if (f.accountWarnings.length === 0) return <T color="inkSecondary">{t('forecast.warn.none')}</T>;
          return (
            <>
              {f.accountWarnings.map((w) => {
                const m = (v: number) => formatMoney(v, w.currency, cfg, hide);
                return (
                  <View key={w.accountId} style={{ gap: th.s.smd }}>
                    <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.errorTint, borderWidth: 1, borderColor: th.c.error }}>
                      <AlertCircle size={20} color={th.c.error} />
                      <View style={{ flex: 1 }}>
                        <T color="error">{tf('forecast.warn.banner', { name: w.name, date: formatDate(w.firstDate).slice(0, 5) + '/' + w.firstDate.slice(0, 4) })}</T>
                      </View>
                    </View>
                    <Card style={{ padding: 0 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: th.s.smd }}>
                        <T v="cardTitle">{w.name}</T>
                        <StatusTag tone="warning" text={t('forecast.tag')} />
                      </View>
                      <Row label={t('forecast.warn.current')} value={m(w.balanceMinor)} />
                      {w.due && <Row label={`${tf('forecast.warn.due', { date: formatDate(w.firstDate).slice(0, 5) })} (${w.due.name})`} value={m(w.due.amountMinor)} />}
                      <Row label={t('forecast.warn.after')} value={m(w.afterMinor)} bad />
                    </Card>
                    <T v="caption" color="inkTertiary">{w.due ? tf('forecast.warn.note_noneg', { name: w.due.name }) : t('forecast.warn.note_generic')}</T>
                    <Button label={tf('forecast.warn.transfer', { name: w.name })} onPress={() => router.push({ pathname: '/(tabs)/add', params: { transferTo: w.accountId } })} />
                    <Button kind="secondary" label={t('forecast.warn.view')} onPress={() => router.push(`/accounts/${w.accountId}`)} />
                  </View>
                );
              })}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}

function Row({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm, padding: th.s.smd, borderTopWidth: 1, borderTopColor: th.c.hairline }}>
      <View style={{ flex: 1 }}>
        <T color="inkSecondary">{label}</T>
      </View>
      <MoneyText kind={bad ? 'expense' : 'neutral'} text={value} />
    </View>
  );
}
