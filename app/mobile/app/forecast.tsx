/**
 * Mục đích: màn Dự báo dòng tiền — luôn ghi rõ là ước tính, biểu đồ thực tế/dự báo, thu/chi dự kiến, cảnh báo số dư âm,
 * chi tiết theo tuần (bảng/biểu đồ) và bảng giả định.
 * Quy tắc: FCS-BR-001..006. Tầm nhìn và nguồn lấy từ cấu hình/tuỳ chọn, không cố định trong mã.
 * Phụ thuộc: useData, logic/forecastVm, ui, lineChart.
 */
import { t, tf, hasKey, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { AlertCircle, SlidersHorizontal, TrendingUp } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { ToggleRow } from '@/components/familyUi';
import { LineChart } from '@/components/lineChart';
import { StatusTag } from '@/components/statusTag';
import { useHideBalances } from '@/runtime/privacyPref';
import { buildForecast, defaultOptions, type ForecastOptions, type ForecastVm } from '@/logic/forecastVm';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { BarChart, Button, Card, Choice, IconButton, MoneyText, PageHeader, ProgressBar, Screen, StateView, T, UnderlineTabs } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

const short = (d: string) => formatDate(d).slice(0, 5);

export default function Forecast() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [opts, setOpts] = useState<ForecastOptions>(() => defaultOptions(cfg));
  const [sheet, setSheet] = useState(false);
  const [draft, setDraft] = useState(opts);
  const [tab, setTab] = useState<'table' | 'chart'>('table');
  const [openWeek, setOpenWeek] = useState<string>();
  const money = (v: number) => formatMoney(v, cfg.baseCurrency, cfg, hide);
  const banner = (key: string, text: string) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={`${text}. ${t('forecast.warn.see')}`}
      onPress={() => router.push('/forecast-warning')}
      style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'flex-start', padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.errorTint, borderWidth: 1, borderColor: th.c.error }}
    >
      <AlertCircle size={20} color={th.c.error} />
      <View style={{ flex: 1, gap: 2 }}>
        <T color="error">{text}</T>
        <T v="caption" color="error" style={{ fontWeight: '600' }}>{t('forecast.warn.see')}</T>
      </View>
    </Pressable>
  );
  const weekCards = (f: ForecastVm) =>
    f.weeks.map((w) => {
      const id = w.startDate;
      const isOpen = openWeek === id;
      const items = f.known.filter((k) => k.date >= w.startDate && k.date <= w.endDate);
      return (
        <Card key={id} style={{ padding: 0 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: isOpen }}
            accessibilityLabel={`${short(w.startDate)}–${short(w.endDate)}, ${t('forecast.week_final')} ${money(w.endBalanceMinor)}`}
            onPress={() => setOpenWeek(isOpen ? undefined : id)}
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: th.s.smd, gap: th.s.ssm }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <T style={{ fontWeight: '600' }}>{`${short(w.startDate)} – ${short(w.endDate)}`}</T>
              <T v="caption" color="inkSecondary">{tf('forecast.week_flow', { inc: money(w.incomeMinor), exp: money(w.expenseMinor) })}</T>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <T v="caption" color="inkSecondary">{t('forecast.week_final')}</T>
              <MoneyText kind={w.endBalanceMinor < 0 ? 'expense' : 'neutral'} text={money(w.endBalanceMinor)} />
              <T v="caption" color="inkTertiary">{`${t('forecast.week_min')}: ${money(w.minBalanceMinor)}`}</T>
            </View>
          </Pressable>
          {isOpen && (
            <View style={{ borderTopWidth: 1, borderTopColor: th.c.hairline, padding: th.s.smd, gap: th.s.ssm }}>
              <T v="label" color="inkSecondary">{tf('forecast.known_in_week', { range: `${short(w.startDate)}–${short(w.endDate)}` })}</T>
              {items.length === 0 && f.variablePerDayMinor === 0 && <T color="inkSecondary">{t('forecast.week_none')}</T>}
              {items.map((k, i) => (
                <View key={`${k.date}-${k.name}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm }}>
                  <View style={{ flex: 1 }}>
                    <T>{k.name}</T>
                    <T v="caption" color="inkTertiary">{formatDate(k.date)}</T>
                  </View>
                  <MoneyText kind={k.amountMinor < 0 ? 'expense' : 'income'} text={`${k.amountMinor < 0 ? '−' : '+'}${money(Math.abs(k.amountMinor))}`} />
                </View>
              ))}
              {f.variablePerDayMinor > 0 && (
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm }}>
                  <View style={{ flex: 1 }}>
                    <T>{t('forecast.daily_spend')}</T>
                    <T v="caption" color="inkTertiary">{t('forecast.daily_spend_sub')}</T>
                  </View>
                  <MoneyText kind="expense" text={`−${money(f.variablePerDayMinor)}${t('forecast.per_day')}`} />
                </View>
              )}
            </View>
          )}
        </Card>
      );
    });
  return (
    <Screen>
      <PageHeader
        title={t('forecast.title')}
        onBack={() => router.back()}
        right={
          <IconButton
            label={t('forecast.settings')}
            onPress={() => {
              setDraft(opts);
              setSheet(true);
            }}
          >
            <SlidersHorizontal size={22} color={th.c.ink} />
          </IconButton>
        }
      />
      <Choice
        label={t('forecast.horizon')}
        value={String(opts.horizonDays)}
        onChange={(v) => setOpts({ ...opts, horizonDays: Number(v) })}
        options={cfg.forecastHorizonDays.map((n) => ({ value: String(n), label: `${n} ${t('forecast.days_unit')}` }))}
      />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const f = buildForecast(d, opts, localToday(new Date()), cfg);
          const lastDate = f.points[f.points.length - 1]?.date ?? '';
          const mid = f.points[Math.floor(f.points.length / 2)]?.date ?? '';
          const first = f.history[0]?.date ?? f.points[0]?.date ?? '';
          if (!f.hasAnySource)
            return (
              <>
                <Card style={{ alignItems: 'center', gap: th.s.ssm }}>
                  <View style={{ width: 44, height: 44, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                    <TrendingUp size={22} color={th.c.primary} />
                  </View>
                  <T v="cardTitle" style={{ textAlign: 'center' }}>{t('forecast.empty.title')}</T>
                  <T color="inkSecondary" style={{ textAlign: 'center' }}>{tf('forecast.empty.body', { n: f.minHistoryDays })}</T>
                  <View style={{ alignSelf: 'stretch', gap: th.s.ssm }}>
                    <Button label={t('forecast.empty.create')} onPress={() => router.push('/recurring/edit')} />
                    <Button kind="secondary" label={t('forecast.empty.record')} onPress={() => router.push('/(tabs)/add')} />
                  </View>
                </Card>
                <Card style={{ gap: th.s.ssm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T color="inkSecondary">{t('forecast.empty.progress')}</T>
                    <T style={{ fontWeight: '600' }}>{tf('forecast.empty.days', { a: Math.min(f.historyDays, f.minHistoryDays), b: f.minHistoryDays })}</T>
                  </View>
                  <ProgressBar pct={Math.round((Math.min(f.historyDays, f.minHistoryDays) / Math.max(1, f.minHistoryDays)) * 100)} />
                </Card>
              </>
            );
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <T v="secondary" color="inkSecondary">{tf('forecast.balance_on', { date: formatDate(lastDate) })}</T>
                  <StatusTag tone="warning" text={t('forecast.tag')} />
                </View>
                <MoneyText v="amountLg" kind={f.endBalanceMinor < 0 ? 'expense' : 'neutral'} text={`≈ ${money(f.endBalanceMinor)}`} />
                <T v="caption" color="inkTertiary">{`${t('forecast.start')}: ${money(f.startBalanceMinor)}`}</T>
                <LineChart
                  actual={f.history.map((h) => h.balanceMinor)}
                  forecast={f.points.map((p) => p.balanceMinor)}
                  summary={`${t('forecast.line_label')}. ${t('forecast.start')}: ${money(f.startBalanceMinor)}. ${t('forecast.end')}: ${money(f.endBalanceMinor)}. ${t('forecast.estimate_short')}`}
                  todayLabel={t('forecast.today')}
                  edgeLabels={[short(first), short(mid), short(lastDate)]}
                />
                <View style={{ flexDirection: 'row', gap: th.s.smd }}>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <View style={{ width: 18, height: 0, borderTopWidth: 2, borderTopColor: th.c.primary }} />
                    <T v="caption" color="inkSecondary">{t('forecast.legend_actual')}</T>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <View style={{ width: 18, height: 0, borderTopWidth: 2, borderTopColor: th.c.primary, borderStyle: 'dashed' }} />
                    <T v="caption" color="inkSecondary">{t('forecast.legend_forecast')}</T>
                  </View>
                </View>
              </Card>
              <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                <Card style={{ flex: 1, gap: 2 }}>
                  <T v="caption" color="inkSecondary">{t('forecast.income')}</T>
                  <MoneyText kind="income" v="sectionTitle" text={`+${money(f.incomeMinor)}`} />
                </Card>
                <Card style={{ flex: 1, gap: 2 }}>
                  <T v="caption" color="inkSecondary">{t('forecast.expense')}</T>
                  <MoneyText kind="expense" v="sectionTitle" text={`−${money(f.expenseMinor)}`} />
                </Card>
              </View>
              {f.totalNegativeFrom && banner('total', `${t('forecast.negative_total')} ${formatDate(f.totalNegativeFrom)}`)}
              {f.accountWarnings.map((w) => banner(w.accountId, `${w.name} ${t('forecast.negative_account')} ${formatDate(w.firstDate)}`))}
              {f.insufficientHistory && (
                <Card style={{ gap: 4 }}>
                  <T>{t('forecast.insufficient.title')}</T>
                  <T v="secondary" color="inkSecondary">{t('forecast.insufficient.body')}</T>
                </Card>
              )}
              {!f.hasAnySource ? (
                <Card style={{ gap: 4 }}>
                  <T>{t('forecast.no_source.title')}</T>
                  <T v="secondary" color="inkSecondary">{t('forecast.no_source.body')}</T>
                </Card>
              ) : (
                <>
                  <T v="sectionTitle" accessibilityRole="header">{t('forecast.assumptions')}</T>
                  {f.assumptions.map((a) => {
                    const k = `forecast.assume.${a}`;
                    return (
                      <T key={a} v="secondary">
                        • {hasKey(k) ? t(k as MessageKey) : a}
                      </T>
                    );
                  })}
                  <T v="sectionTitle" accessibilityRole="header">{t('forecast.weeks')}</T>
                  <UnderlineTabs
                    value={tab}
                    onChange={setTab}
                    options={[
                      { value: 'table', label: t('forecast.tab.table') },
                      { value: 'chart', label: t('forecast.tab.chart') },
                    ]}
                  />
                  {tab === 'table' ? (
                    weekCards(f)
                  ) : (
                    <Card>
                      <BarChart title={t('forecast.chart')} format={money} data={f.weeks.map((w) => ({ label: short(w.endDate), value: w.endBalanceMinor }))} />
                    </Card>
                  )}
                </>
              )}
              {f.foreignExcluded > 0 && (
                <T v="caption" color="inkTertiary">{t('forecast.foreign_note')} ({f.foreignExcluded})</T>
              )}
              <T v="caption" color="inkTertiary">{t('forecast.transfer_note')}</T>
            </>
          );
        }}
      </StateView>
      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable accessibilityLabel={t('currency.pick.close')} onPress={() => setSheet(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        <View accessibilityViewIsModal style={{ maxHeight: '90%', backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg }}>
          <ScrollView contentContainerStyle={{ padding: th.s.s20, gap: th.s.smd }}>
            <T v="sectionTitle" accessibilityRole="header">{t('forecast.settings')}</T>
            <Card style={{ padding: 0 }}>
              <ToggleRow title={t('forecast.src.recurring')} hint={t('forecast.src.recurring.hint')} value={draft.recurring} onChange={(v) => setDraft({ ...draft, recurring: v })} />
              <ToggleRow title={t('forecast.src.budget')} hint={t('forecast.src.budget.hint')} value={draft.budget} onChange={(v) => setDraft({ ...draft, budget: v })} />
              <ToggleRow title={t('forecast.src.avg')} hint={tf('forecast.src.avg.hint', { n: cfg.forecastHistoryWindowDays })} value={draft.avgSpend} onChange={(v) => setDraft({ ...draft, avgSpend: v })} />
            </Card>
            <Choice
              label={t('forecast.horizon')}
              value={String(draft.horizonDays)}
              onChange={(v) => setDraft({ ...draft, horizonDays: Number(v) })}
              options={cfg.forecastHorizonDays.map((n) => ({ value: String(n), label: `${n} ${t('forecast.days_unit')}` }))}
            />
            <T v="caption" color="inkTertiary">{t('forecast.estimate_note')}</T>
            <Button
              label={t('forecast.apply')}
              onPress={() => {
                setOpts(draft);
                setSheet(false);
              }}
            />
          </ScrollView>
        </View>
      </Modal>
    </Screen>
  );
}
