/**
 * Mục đích: Phương án tất toán (LIA-12) — so sánh giữ lịch hiện tại với trả thêm mỗi tháng: tháng kết thúc, tổng lãi còn lại, lãi tiết kiệm.
 * Quy tắc: LIA-BR-015/016 (ước tính, chưa tính phí tất toán sớm). Không đoán: khoản trả không bù lãi thì báo không bao giờ hết nợ.
 * Phụ thuộc: logic/liabilityPlan.comparePayoff, ui.
 */
import { hasKey, t, tf } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatMoney, localToday, parseAmountInput } from '@/logic/format';
import { comparePayoff } from '@/logic/liabilityPlan';
import { StatusTag } from '@/components/statusTag';
import { Button, Card, Field, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

const my = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

export default function LiabilityPayoff() {
  const { id, months: monthsParam } = useLocalSearchParams<{ id: string; months?: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, wealth, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [extra, setExtra] = useState<string | null>(null);
  const [fail, setFail] = useState<string>();
  const today = localToday(new Date());
  return (
    <Screen>
      <PageHeader title={t('liability.payoff.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const l = d.liabilities.find((x) => x.id === id);
          if (!l) return <T color="inkSecondary">{t('liability.empty')}</T>;
          const exp = cfg.currencies.find((c) => c.code === l.currency)?.exponent ?? 0;
          const m = (v: number) => formatMoney(v, l.currency, cfg, hide);
          const months = Number(monthsParam) || cfg.defaultScheduleMonths;
          const savedText = l.payoffExtraMinor ? String(l.payoffExtraMinor / 10 ** exp).replace('.', ',') : '';
          const shownExtra = extra ?? savedText;
          const extraMinor = shownExtra.trim() ? (parseAmountInput(shownExtra, exp) ?? 0) : 0;
          const c = comparePayoff(l.outstandingMinor, l.annualRatePct, months, extraMinor, today, l.dueDate, l.earlyFeePct);
          const using = extraMinor > 0 && extraMinor === l.payoffExtraMinor;
          const savePlan = (v: number | undefined) => {
            try {
              wealth?.editLiability(l.id, { payoffExtraMinor: v });
              setFail(undefined);
              if (v === undefined) setExtra('');
              bump();
            } catch (e) {
              setFail(t(domainErrorKey(e, hasKey)));
            }
          };
          const row = (label: string, value: string) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="secondary" color="inkSecondary">{label}</T>
              <T style={{ fontWeight: '600' }}>{value}</T>
            </View>
          );
          return (
            <>
              <Field label={`${t('liability.payoff.extra')} (${l.currency})`} value={shownExtra} onChangeText={setExtra} keyboardType="decimal-pad" />
              {c === null ? (
                <T color="inkSecondary">{t('liability.payoff.no_rate')}</T>
              ) : (
                <>
                  <Card style={{ gap: th.s.ssm }}>
                    <T v="cardTitle">{t('liability.payoff.keep')}</T>
                    <T v="caption" color="inkTertiary">{t('liability.payoff.keep_sub')}</T>
                    {row(t('liability.payoff.end'), my(c.keep.endDate))}
                    {row(t('liability.payoff.interest_left'), m(c.keep.totalInterestMinor))}
                  </Card>
                  {extraMinor > 0 && (
                    <Card style={{ gap: th.s.ssm, backgroundColor: th.c.primaryTint, borderColor: th.c.primary, borderWidth: 1 }}>
                      <T v="cardTitle">{tf('liability.payoff.extra_title', { amount: m(extraMinor) })}</T>
                      {c.extra ? (
                        <>
                          {c.extra.feeMinor > 0 ? (
                            c.extra.netSavedMinor > 0 ? (
                              <StatusTag tone="success" text={tf('liability.payoff.net_saved', { amount: m(c.extra.netSavedMinor) })} />
                            ) : (
                              <T color="warning">{t('liability.payoff.no_gain')}</T>
                            )
                          ) : (
                            c.extra.savedInterestMinor > 0 && <StatusTag tone="success" text={tf('liability.payoff.saved', { amount: m(c.extra.savedInterestMinor) })} />
                          )}
                          <T v="caption" color="inkSecondary">{t('liability.payoff.vs')}</T>
                          {row(t('liability.payoff.end'), my(c.extra.endDate))}
                          {row(t('liability.payoff.interest_left'), m(c.extra.totalInterestMinor))}
                          {c.extra.feeMinor > 0 && row(t('liability.payoff.fee'), m(c.extra.feeMinor))}
                          {using ? <StatusTag tone="success" text={t('liability.payoff.using')} /> : <Button label={t('liability.payoff.use')} onPress={() => savePlan(extraMinor)} />}
                        </>
                      ) : (
                        <T color="warning">{t('liability.payoff.never')}</T>
                      )}
                    </Card>
                  )}
                </>
              )}
              {l.payoffExtraMinor !== undefined && <Button kind="secondary" label={t('liability.payoff.drop')} onPress={() => savePlan(undefined)} />}
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{fail}</T>}
              <T v="caption" color="inkTertiary">{l.earlyFeePct ? t('liability.payoff.note_fee') : t('liability.payoff.note')}</T>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
