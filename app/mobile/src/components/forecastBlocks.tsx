/**
 * Mục đích: khối dự báo dùng ở màn khác — thẻ "Dự báo N ngày" ở Tổng quan (HOME-01d) và banner cảnh báo âm ở chi tiết tài khoản (ACC-02b).
 * Quy tắc: FCS-BR-001 (luôn ghi Ước tính), FCS-BR-005 (cảnh báo âm). Phụ thuộc: logic/forecastVm, lineChart.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { AlertCircle } from 'lucide-react-native';
import { moneyKind } from '@/logic/recurringVm';
import React from 'react';
import { Pressable, View } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { LineChart } from '@/components/lineChart';
import { buildForecast, defaultOptions, type ForecastVm } from '@/logic/forecastVm';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { upcomingRules } from '@/logic/recurringVm';
import { Card, MoneyText, T } from '@/components/ui';
import { useRuntime, type Data } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

function forecastOf(d: Data, cfg: ReturnType<typeof useRuntime>['cfg']): ForecastVm {
  return buildForecast(d, defaultOptions(cfg), localToday(new Date()), cfg);
}

/** Thẻ Dự báo ngắn ở Tổng quan; ẩn khi chưa đủ dữ liệu. */
export function HomeForecastCard({ d, hide }: { d: Data; hide: boolean }) {
  const th = useTheme();
  const router = useRouter();
  const { cfg } = useRuntime();
  const f = forecastOf(d, cfg);
  if (!f.hasAnySource) return null;
  const last = f.points[f.points.length - 1]?.date ?? '';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('forecast.home.view')} onPress={() => router.push('/forecast')} style={{ minHeight: MIN_TOUCH }}>
      <Card style={{ gap: th.s.ssm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="cardTitle">{tf('forecast.home.title', { n: f.points.length })}</T>
          <StatusTag tone="warning" text={t('forecast.tag')} />
        </View>
        <LineChart
          actual={f.history.map((h) => h.balanceMinor)}
          forecast={f.points.map((p) => p.balanceMinor)}
          summary={`${t('forecast.line_label')}. ${t('forecast.estimate_short')}`}
          todayLabel=""
          edgeLabels={['', '', '']}
          height={64}
        />
        <T v="secondary" color="inkSecondary">
          {tf('forecast.home.balance', { date: formatDate(last).slice(0, 5) + '/' + last.slice(0, 4), amount: formatMoney(f.endBalanceMinor, cfg.baseCurrency, cfg, hide) })}
        </T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {f.accountWarnings.length > 0 ? <T v="caption" color="error">{tf('forecast.home.neg', { n: f.accountWarnings.length })}</T> : <View />}
          <T v="caption" color="primary" style={{ fontWeight: '600' }}>{t('forecast.home.view')}</T>
        </View>
      </Card>
    </Pressable>
  );
}

/** Banner "tài khoản có thể âm" ở chi tiết tài khoản; không hiện nếu tài khoản không có cảnh báo. */
export function AccountForecastBanner({ d, accountId }: { d: Data; accountId: string }) {
  const th = useTheme();
  const router = useRouter();
  const { cfg } = useRuntime();
  const w = forecastOf(d, cfg).accountWarnings.find((x) => x.accountId === accountId);
  if (!w) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/forecast-warning')}
      style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.errorTint, borderWidth: 1, borderColor: th.c.error, minHeight: MIN_TOUCH }}
    >
      <AlertCircle size={20} color={th.c.error} />
      <View style={{ flex: 1 }}>
        <T color="error">{tf('forecast.account_banner', { date: formatDate(w.firstDate).slice(0, 5) })}</T>
      </View>
    </Pressable>
  );
}

/** Khối "Sắp đến hạn" ở Tổng quan (HOME-01b): vài khoản định kỳ gần nhất; ẩn khi chưa có quy tắc đang chạy. */
export function HomeUpcomingCard({ d }: { d: Data }) {
  const th = useTheme();
  const router = useRouter();
  const { cfg } = useRuntime();
  const rows = upcomingRules(d.rules, localToday(new Date()), cfg.recurring.homeUpcomingMax);
  if (rows.length === 0) return null;
  return (
    <Card style={{ padding: 0 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: th.s.smd }}>
        <T v="cardTitle">{t('home.upcoming.title')}</T>
        <Pressable accessibilityRole="button" onPress={() => router.push('/recurring/calendar')} style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}>
          <T color="primary">{t('home.upcoming.calendar')}</T>
        </Pressable>
      </View>
      {rows.map(({ rule: r, dueDate }) => {
        const cur = d.accounts.find((a) => a.id === r.accountId)?.currency ?? cfg.baseCurrency;
        return (
          <Pressable
            key={r.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/recurring/[id]', params: { id: r.id } })}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: th.s.smd, minHeight: 56, borderTopWidth: 1, borderTopColor: th.c.hairline }}
          >
            <View style={{ gap: 2, flexShrink: 1 }}>
              <T style={{ fontWeight: '600' }}>{r.name}</T>
              <T v="caption" color="inkSecondary">{formatDate(dueDate).slice(0, 5)}</T>
            </View>
            <MoneyText kind={moneyKind(r.kind)} text={`${r.kind === 'income' ? '+' : '−'}${formatMoney(r.amountMinor, cur, cfg)}`} />
          </Pressable>
        );
      })}
    </Card>
  );
}
