/**
 * Mục đích: Báo cáo tháng này — chi tiêu ròng theo danh mục (công thức chung, hoàn tiền trừ vào chi).
 * Quy tắc: REP-BR-004/007, GBR-013. Phụ thuộc: buildCategoryBreakdown, ui.
 */
import { t } from '@pfm/i18n';
import React from 'react';
import { View } from 'react-native';
import { formatMoney, localToday } from '@/logic/format';
import { buildCategoryBreakdown } from '@/logic/homeVm';
import { readyOrEmpty } from '@/logic/screenState';
import { Card, MoneyText, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Reports() {
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const th = useTheme();
  const today = localToday(new Date());
  const rows = state.kind === 'ready' ? buildCategoryBreakdown(state.data.accounts, state.data.txns, state.data.rates, today.slice(0, 7), today, cfg) : [];
  const shown = state.kind === 'ready' ? readyOrEmpty(state.data, rows.length === 0) : state;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{t('reports.title')}</T>
      <T v="secondary" color="inkSecondary">{`${t('reports.month')}: ${today.slice(5, 7)}/${today.slice(0, 4)}`}</T>
      <StateView state={shown} onRetry={reload} empty={{ title: t('reports.empty.title'), body: t('reports.empty.body') }}>
        {(d) => (
          <>
            <T v="sectionTitle">{t('reports.by_category')}</T>
            {rows.map((r) => (
              <Card key={r.categoryId} style={{ gap: th.s.sxs }} >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T>{d.categories.find((c) => c.id === r.categoryId)?.name ?? t('txn.no_category')}</T>
                  <MoneyText text={formatMoney(r.minor, cfg.baseCurrency, cfg)} kind="expense" />
                </View>
                <View accessible accessibilityLabel={`${r.pct.toFixed(0)}%`} style={{ height: 6, borderRadius: 3, backgroundColor: th.c.hairline }}>
                  <View style={{ width: `${Math.max(2, r.pct)}%`, height: 6, borderRadius: 3, backgroundColor: th.c.primary }} />
                </View>
                <T v="caption" color="inkTertiary">{`${r.pct.toFixed(0)}%`}</T>
              </Card>
            ))}
          </>
        )}
      </StateView>
    </Screen>
  );
}
