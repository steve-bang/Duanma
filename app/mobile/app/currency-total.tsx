/**
 * Mục đích: Tiền tệ gốc và tổng quy đổi (CUR-04) cùng trạng thái thiếu tỷ giá (CUR-07): tổng về tiền tệ gốc, chi tiết từng tiền tệ,
 * cảnh báo tiền tệ chưa có tỷ giá (không cộng vào tổng), lối vào nhập tỷ giá.
 * Quy tắc: CUR-BR-002/004/007 (không cộng trực tiếp hai tiền tệ; thiếu tỷ giá thì loại khỏi tổng và nói rõ).
 * Phụ thuộc: logic/accountsVm.currencyBreakdown, useData, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { AlertCircle, ChevronRight, Globe, TrendingUp } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { currencyBreakdown } from '@/logic/accountsVm';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { formatRate } from '@/logic/rateInput';
import { Button, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function CurrencyTotal() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const base = cfg.currencies.find((c) => c.code === cfg.baseCurrency);
  return (
    <Screen>
      <PageHeader title={t('currency.total.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const today = localToday(new Date());
          const b = currencyBreakdown(d.accounts, d.txns, d.rates, today, cfg);
          const m = (v: number, cur: string) => formatMoney(v, cur, cfg, hide);
          const onlyBase = b.rows.every((r) => r.status === 'base');
          const link = (icon: React.ReactNode, title: string, sub: string, to: string) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${sub}`}
              onPress={() => router.push(to)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 64, paddingHorizontal: th.s.smd, borderTopWidth: 1, borderTopColor: th.c.hairline }}
            >
              {icon}
              <View style={{ flex: 1 }}>
                <T>{title}</T>
                <T v="caption" color="inkTertiary">{sub}</T>
              </View>
              <ChevronRight size={18} color={th.c.inkTertiary} />
            </Pressable>
          );
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <T v="secondary" color="inkSecondary">{tf('currency.total.label', { cur: cfg.baseCurrency })}</T>
                <MoneyText v="amountLg" text={m(b.totalMinor, cfg.baseCurrency)} />
                {b.asOf && <T v="caption" color="inkTertiary">{tf('currency.total.asof', { date: formatDate(b.asOf) })}</T>}
                {onlyBase && <T v="caption" color="inkTertiary">{t('currency.total.only_base')}</T>}
                {b.missing.length > 0 && (
                  <StatusTag
                    tone="warning"
                    text={tf('currency.total.missing_tag', { n: b.rows.filter((r) => r.status === 'missing').reduce((s, r) => s + r.accountCount, 0), cur: b.missing.join(', ') })}
                  />
                )}
              </Card>
              {b.missing.length > 0 && (
                <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.warningTint, borderWidth: 1, borderColor: th.c.warningFill }}>
                  <AlertCircle size={20} color={th.c.warning} />
                  <View style={{ flex: 1 }}>
                    <T color="warning">{tf('currency.total.missing_banner', { cur: b.missing.join(', ') })}</T>
                  </View>
                </View>
              )}
              <Card style={{ padding: 0 }}>
                {b.rows.map((r, i) => (
                  <View key={r.currency} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm, padding: th.s.smd, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={{ fontWeight: '600' }}>{r.currency}</T>
                      <T v="caption" color={r.status === 'missing' ? 'warning' : 'inkSecondary'}>
                        {r.status === 'base'
                          ? m(r.nativeMinor, r.currency)
                          : r.status === 'missing'
                            ? tf('currency.total.row_missing', { amount: m(r.nativeMinor, r.currency) })
                            : r.status === 'stale'
                              ? tf('currency.total.row_stale', { amount: m(r.nativeMinor, r.currency), rate: formatRate(r.rate!), n: r.ageDays! })
                              : tf('currency.total.row_rate', { amount: m(r.nativeMinor, r.currency), rate: formatRate(r.rate!) })}
                      </T>
                    </View>
                    {r.convertedMinor !== undefined ? <MoneyText text={m(r.convertedMinor, cfg.baseCurrency)} /> : <T color="warning">{t('currency.total.not_converted')}</T>}
                  </View>
                ))}
              </Card>
              {b.missing.map((cur) => (
                <Button key={cur} label={tf('currency.total.enter_rate', { cur })} onPress={() => router.push('/rates')} />
              ))}
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {link(<Globe size={20} color={th.c.inkSecondary} />, t('currency.total.base_row'), `${cfg.baseCurrency} · ${base?.name ?? ''}`, '/rates')}
                {link(<TrendingUp size={20} color={th.c.inkSecondary} />, t('currency.total.rates_row'), b.asOf ? tf('currency.total.rates_sub', { date: formatDate(b.asOf) }) : t('rates.none'), '/rates')}
              </Card>
              <T v="caption" color="inkTertiary">{t('currency.total.note')}</T>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
