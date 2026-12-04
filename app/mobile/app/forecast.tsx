/**
 * Mục đích: màn Dự báo dòng tiền — luôn ghi rõ là ước tính, nêu giả định, cảnh báo số dư âm, chi tiết theo tuần.
 * Quy tắc: FCS-BR-001..006. Tầm nhìn và nguồn lấy từ cấu hình/tuỳ chọn, không cố định trong mã.
 * Phụ thuộc: useData, logic/forecastVm, ui.
 */
import { t, hasKey, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { buildForecast, defaultOptions, type ForecastOptions } from '@/logic/forecastVm';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { BarChart, Button, Card, Choice, MoneyText, MultiChoice, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Forecast() {
  const router = useRouter();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [opts, setOpts] = useState<ForecastOptions>(() => defaultOptions(cfg));
  const sources = [
    ...(opts.recurring ? ['recurring'] : []),
    ...(opts.budget ? ['budget'] : []),
    ...(opts.avgSpend ? ['avg'] : []),
  ];
  const money = (v: number) => formatMoney(v, cfg.baseCurrency, cfg, hide);
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('forecast.title')}
      </T>
      <T v="secondary" color="inkSecondary">
        {t('forecast.estimate_note')}
      </T>
      <T v="label">{t('forecast.horizon')}</T>
      <Choice
        value={String(opts.horizonDays)}
        onChange={(v) => setOpts({ ...opts, horizonDays: Number(v) })}
        options={cfg.forecastHorizonDays.map((n) => ({
          value: String(n),
          label: `${n} ${t('forecast.days_unit')}`,
        }))}
      />
      <T v="label">{t('forecast.sources')}</T>
      <MultiChoice
        values={sources}
        onChange={(v) =>
          setOpts({
            ...opts,
            recurring: v.includes('recurring'),
            budget: v.includes('budget'),
            avgSpend: v.includes('avg'),
          })
        }
        options={[
          { value: 'recurring', label: t('forecast.src.recurring') },
          { value: 'budget', label: t('forecast.src.budget') },
          { value: 'avg', label: t('forecast.src.avg') },
        ]}
      />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const f = buildForecast(d, opts, localToday(new Date()), cfg);
          return (
            <>
              <Card style={{ gap: 4 }}>
                <T v="secondary" color="inkSecondary">
                  {t('forecast.start')}
                </T>
                <MoneyText text={money(f.startBalanceMinor)} v="sectionTitle" />
                <T v="secondary" color="inkSecondary">
                  {t('forecast.end')} · {formatDate(f.points[f.points.length - 1]?.date ?? '')}
                </T>
                <MoneyText
                  text={money(f.endBalanceMinor)}
                  v="sectionTitle"
                  kind={f.endBalanceMinor < 0 ? 'expense' : 'neutral'}
                />
              </Card>
              {f.totalNegativeFrom && (
                <Card accessibilityRole="alert">
                  <T color="error">
                    {t('forecast.negative_total')} {formatDate(f.totalNegativeFrom)}
                  </T>
                </Card>
              )}
              {f.accountWarnings.map((w) => (
                <Card key={w.accountId} accessibilityRole="alert">
                  <T color="error">
                    {w.name} {t('forecast.negative_account')} {formatDate(w.firstDate)}
                  </T>
                </Card>
              ))}
              {f.insufficientHistory && (
                <Card style={{ gap: 4 }}>
                  <T>{t('forecast.insufficient.title')}</T>
                  <T v="secondary" color="inkSecondary">
                    {t('forecast.insufficient.body')}
                  </T>
                </Card>
              )}
              {!f.hasAnySource ? (
                <Card style={{ gap: 4 }}>
                  <T>{t('forecast.no_source.title')}</T>
                  <T v="secondary" color="inkSecondary">
                    {t('forecast.no_source.body')}
                  </T>
                </Card>
              ) : (
                <>
                  <T v="sectionTitle" accessibilityRole="header">
                    {t('forecast.assumptions')}
                  </T>
                  {f.assumptions.map((a) => {
                    const k = `forecast.assume.${a}`;
                    return (
                      <T key={a} v="secondary">
                        • {hasKey(k) ? t(k as MessageKey) : a}
                      </T>
                    );
                  })}
                  <T v="sectionTitle" accessibilityRole="header">
                    {t('forecast.weeks')}
                  </T>
                  <Card>
                    <BarChart
                      title={t('forecast.chart')}
                      format={money}
                      data={f.weeks.map((w) => ({ label: formatDate(w.endDate).slice(0, 5), value: w.endBalanceMinor }))}
                    />
                  </Card>
                  {f.weeks.map((w) => (
                    <Card key={w.startDate} style={{ gap: 2 }}>
                      <T v="secondary" color="inkSecondary">
                        {formatDate(w.startDate)} – {formatDate(w.endDate)}
                      </T>
                      <MoneyText
                        text={`${t('forecast.week_end')}: ${money(w.endBalanceMinor)}`}
                        kind={w.endBalanceMinor < 0 ? 'expense' : 'neutral'}
                      />
                      <T v="caption" color="inkTertiary">
                        {t('forecast.week_min')}: {money(w.minBalanceMinor)}
                      </T>
                    </Card>
                  ))}
                </>
              )}
              {f.foreignExcluded > 0 && (
                <T v="caption" color="inkTertiary">
                  {t('forecast.foreign_note')} ({f.foreignExcluded})
                </T>
              )}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
