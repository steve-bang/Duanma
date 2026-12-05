/**
 * Mục đích: Lịch trả nợ ước tính (LIA-11) — dư nợ, kỳ tới, bảng Kỳ/Gốc/Lãi/Tổng; đổi số kỳ; lối sang so sánh tất toán.
 * Quy tắc: LIA-BR-015 (chỉ ước tính theo lãi suất đã nhập). Phụ thuộc: logic/wealthVm.buildSchedule, liabilityPlan.periodDate, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { amountToText, formatDate, formatMoney, localToday } from '@/logic/format';
import { periodDate } from '@/logic/liabilityPlan';
import { buildSchedule } from '@/logic/wealthVm';
import { StatusTag } from '@/components/statusTag';
import { Button, Card, Field, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function LiabilitySchedule() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [months, setMonths] = useState(String(cfg.defaultScheduleMonths));
  const today = localToday(new Date());
  const cell = (s: string, right = true, bold = false) => (
    <T style={{ flex: 1, textAlign: right ? 'right' : 'left', fontWeight: bold ? '600' : '400' }} v="secondary">{s}</T>
  );
  return (
    <Screen>
      <PageHeader title={t('liability.sched.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const l = d.liabilities.find((x) => x.id === id);
          if (!l) return <T color="inkSecondary">{t('liability.empty')}</T>;
          const m = (v: number) => formatMoney(v, l.currency, cfg, hide);
          const rows = buildSchedule(l, Number(months));
          const first = rows?.[0];
          const exp = cfg.currencies.find((c) => c.code === l.currency)?.exponent ?? 0;
          const hasRule = d.rules.some((r) => r.kind === 'debt' && r.liabilityId === l.id && r.status !== 'ended');
          return (
            <>
              <Card style={{ gap: th.s.sxs }}>
                <T v="caption" color="inkSecondary">{tf('liability.sched.remaining_of', { name: l.name })}</T>
                <MoneyText v="amountLg" kind="expense" text={m(l.outstandingMinor)} />
                {first && <T v="caption" color="inkTertiary">{tf('liability.sched.next', { date: formatDate(periodDate(today, l.dueDate, 1)), amount: m(first.principalMinor + first.interestMinor) })}</T>}
              </Card>
              <Field label={t('liability.schedule.months')} value={months} onChangeText={setMonths} keyboardType="number-pad" />
              {rows === null ? (
                <T v="secondary" color="inkSecondary">{l.annualRatePct === undefined ? t('liability.schedule.no_rate') : t('error.amount_zero')}</T>
              ) : (
                <Card style={{ padding: 0, overflow: 'hidden' }}>
                  <View style={{ flexDirection: 'row', gap: 4, padding: th.s.smd, backgroundColor: th.c.surfaceRaised ?? th.c.hairline }}>
                    {cell(t('liability.sched.col_period'), false, true)}
                    {cell(t('liability.sched.col_principal'), true, true)}
                    {cell(t('liability.sched.col_interest'), true, true)}
                    {cell(t('liability.sched.col_total'), true, true)}
                  </View>
                  {rows.map((r, k) => (
                    <View key={r.n} accessible accessibilityLabel={`${t('liability.schedule.period')} ${r.n}, ${formatDate(periodDate(today, l.dueDate, r.n))}, ${t('liability.schedule.principal')} ${m(r.principalMinor)}, ${t('liability.schedule.interest')} ${m(r.interestMinor)}`} style={{ flexDirection: 'row', gap: 4, padding: th.s.smd, borderTopWidth: 1, borderTopColor: th.c.hairline }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T v="secondary">{formatDate(periodDate(today, l.dueDate, r.n)).slice(0, 5)}</T>
                        {k === 0 && <StatusTag tone="warning" text={t('liability.sched.next_tag')} />}
                      </View>
                      {cell(m(r.principalMinor))}
                      {cell(m(r.interestMinor))}
                      {cell(m(r.principalMinor + r.interestMinor))}
                    </View>
                  ))}
                </Card>
              )}
              <T v="caption" color="inkTertiary">{t('liability.sched.note')}</T>
              {first && l.status === 'active' &&
                (hasRule ? (
                  <T v="caption" color="inkTertiary">{t('liability.sched.remind_exists')}</T>
                ) : (
                  <Button
                    label={t('liability.sched.remind')}
                    onPress={() =>
                      router.push({
                        pathname: '/recurring/edit',
                        params: { kind: 'debt', liabilityId: l.id, name: `${t('recurring.debt.tag')} ${l.name}`, amountText: amountToText(first.principalMinor + first.interestMinor, exp), start: periodDate(today, l.dueDate, 1) },
                      })
                    }
                  />
                ))}
              {rows !== null && <Button kind="secondary" label={t('liability.sched.payoff_link')} onPress={() => router.push({ pathname: '/wealth/liability/payoff', params: { id: l.id, months } })} />}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
