/**
 * Mục đích: Lịch sử định giá của một tài sản — biểu đồ đường có vùng tô, danh sách các lần (kèm chênh lệch so với lần trước), hủy lần cập nhật.
 * Quy tắc: AST-BR-005 (giá trị đầu là bản ghi định giá đầu), hủy chỉ áp dụng cho bản cập nhật, không xóa cứng.
 * Phụ thuộc: logic/wealthVm.valuationHistory, LineChart, WealthService, ui.
 */
import { hasKey, t, tf } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { LineChart } from '@/components/lineChart';
import { StatusTag } from '@/components/statusTag';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney } from '@/logic/format';
import { valuationHistory } from '@/logic/wealthVm';
import { Button, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function AssetValuationHistory() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, wealth, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [fail, setFail] = useState<string>();
  return (
    <Screen>
      <PageHeader title={t('asset.vhist.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const a = d.assets.find((x) => x.id === id);
          if (!a) return <T color="inkSecondary">{t('asset.empty')}</T>;
          const m = (v: number) => formatMoney(v, a.currency, cfg, hide);
          const hist = valuationHistory(d.assetValuations.filter((v) => v.assetId === a.id)); // mới nhất trước
          const asc = [...hist].reverse();
          const first = asc[0];
          const last = asc[asc.length - 1];
          return (
            <>
              <T v="sectionTitle">{a.name}</T>
              {hist.length === 0 || !first || !last ? (
                <T color="inkSecondary">{t('asset.vhist.empty')}</T>
              ) : (
                <>
                  {asc.length > 1 && (
                    <Card style={{ gap: th.s.ssm }}>
                      <T v="cardTitle">{t('asset.vhist.chart')}</T>
                      <LineChart
                        actual={asc.map((v) => v.valueMinor)}
                        forecast={[]}
                        fillActual
                        todayLabel=""
                        summary={tf('asset.vhist.chart_summary', { from: formatDate(first.asOf), to: formatDate(last.asOf), a: m(first.valueMinor), b: m(last.valueMinor) })}
                        edgeLabels={[formatDate(first.asOf).slice(3), '', formatDate(last.asOf).slice(3)]}
                        height={120}
                      />
                    </Card>
                  )}
                  <Card style={{ padding: 0 }}>
                    {hist.map((h, i) => {
                      const prev = hist[i + 1];
                      const diff = prev ? h.valueMinor - prev.valueMinor : 0;
                      return (
                        <View key={h.id ?? i} style={{ padding: th.s.smd, gap: th.s.sxs, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                            <MoneyText kind="neutral" text={m(h.valueMinor)} />
                            {prev && diff !== 0 && (
                              <StatusTag tone={diff > 0 ? 'success' : 'error'} text={tf(diff > 0 ? 'asset.vhist.change_up' : 'asset.vhist.change_down', { amount: m(Math.abs(diff)) })} />
                            )}
                          </View>
                          <T v="caption" color="inkTertiary">{`${formatDate(h.asOf)} · ${t(`history.${h.kind}`)}${h.note ? ` · ${h.note}` : ''}`}</T>
                          {a.owned && h.kind === 'update' && h.id && (
                            <Button
                              kind="secondary"
                              label={t('history.void')}
                              onPress={() =>
                                Alert.alert(t('history.void_confirm'), undefined, [
                                  { text: t('common.cancel'), style: 'cancel' },
                                  {
                                    text: t('history.void'),
                                    style: 'destructive',
                                    onPress: () => {
                                      try {
                                        wealth?.voidValuation(h.id!);
                                        setFail(undefined);
                                        bump();
                                      } catch (e) {
                                        setFail(t(domainErrorKey(e, hasKey)));
                                      }
                                    },
                                  },
                                ])
                              }
                            />
                          )}
                        </View>
                      );
                    })}
                  </Card>
                </>
              )}
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{fail}</T>}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
