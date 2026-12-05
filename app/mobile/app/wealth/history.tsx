/**
 * Mục đích: Lịch sử tài sản ròng (NW-03) — chọn khoảng (6/12/24 tháng từ cấu hình), biểu đồ và các mốc cuối mỗi tháng.
 * Quy tắc: NW-BR-007 (tính lại từ dữ liệu hiện có, tháng hiện tại tính tới hôm nay), GBR-013 (ghi chú giả định).
 * Phụ thuộc: logic/wealthVm, @pfm/domain netWorthHistory, useData, ui.
 */
import { netWorthHistory } from '@pfm/domain';
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { formatMoney, localToday } from '@/logic/format';
import { earliestDate, historyRows, monthsSince, rangeLabel } from '@/logic/wealthVm';
import { NetWorthLine } from '@/components/netWorthLine';
import { Card, Choice, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function WealthHistory() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [months, setMonths] = useState(cfg.netWorthHistoryMonths);
  const [all, setAll] = useState(false);
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg, hide);
  const today = localToday(new Date());
  const ranges = cfg.netWorthHistoryRanges.includes(months)
    ? cfg.netWorthHistoryRanges
    : [...cfg.netWorthHistoryRanges, months].sort((a, b) => a - b);
  return (
    <Screen>
      <PageHeader title={t('wealth.history')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const span = all
            ? monthsSince(
                earliestDate([...d.txns.map((x) => x.date), ...d.assetValuations.map((x) => x.asOf), ...d.liabilityChanges.map((x) => x.asOf)]),
                today,
                cfg.netWorthHistoryAllMax,
              )
            : months;
          const hist = netWorthHistory(
            { accounts: d.accounts, txns: d.txns, assets: d.assets, liabilities: d.liabilities, valuations: d.assetValuations, changes: d.liabilityChanges, rates: d.rates },
            span,
            today,
            cfg,
          );
          return (
            <>
              <Choice
                label={t('wealth.history')}
                value={all ? 'all' : String(months)}
                onChange={(v) => {
                  setAll(v === 'all');
                  if (v !== 'all') setMonths(Number(v));
                }}
                options={[...ranges.map((n) => ({ value: String(n), label: rangeLabel(n) })), { value: 'all', label: t('wealth.history.range_all') }]}
              />
              <Card>
                <NetWorthLine hist={hist} format={(v) => m(v)} />
              </Card>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <T v="secondary" color="inkSecondary" accessibilityRole="header">
                  {t('wealth.history.milestones')}
                </T>
                <T v="secondary" color="inkSecondary">
                  {t('wealth.history.snapshot_hint')}
                </T>
              </View>
              <Card style={{ padding: 0 }}>
                {historyRows(hist, today).map((r, i) => (
                  <View
                    key={r.month}
                    accessible
                    accessibilityLabel={`${r.title}, ${r.snapshot}, ${m(r.netWorthMinor)}`}
                    style={{
                      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: th.s.smd, minHeight: 56,
                      paddingHorizontal: th.s.smd, paddingVertical: th.s.ssm, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <T style={{ fontWeight: '500' }}>{r.title}</T>
                      <T v="caption" color="inkTertiary">
                        {r.snapshot}
                      </T>
                    </View>
                    <MoneyText text={m(r.netWorthMinor)} kind={r.netWorthMinor < 0 ? 'expense' : 'neutral'} />
                  </View>
                ))}
              </Card>
              <T v="caption" color="inkTertiary">
                {t('wealth.history.note')}
              </T>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
