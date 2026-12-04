/**
 * Mục đích: Báo cáo theo tháng — thu/chi/ròng, so sánh với tháng trước, chi tiêu ròng theo danh mục.
 * Quy tắc: REP-BR-004/007 (hoàn tiền trừ vào chi), so sánh kỳ (không chia cho 0), GBR-013.
 * Phụ thuộc: logic/reportVm, ui.
 */
import { t } from '@pfm/i18n';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { formatMoney, localToday } from '@/logic/format';
import { buildReport, monthLabel, shiftMonth } from '@/logic/reportVm';
import { Card, IconButton, MoneyText, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Reports() {
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const th = useTheme();
  const today = localToday(new Date());
  const thisMonth = today.slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  // Dấu và phần trăm đi kèm màu để không chỉ dựa vào màu.
  const diff = (d: { delta: number; pct: number | null }) =>
    `${d.delta > 0 ? '+' : d.delta < 0 ? '−' : ''}${m(Math.abs(d.delta))}${d.pct === null ? '' : ` (${d.pct > 0 ? '+' : d.pct < 0 ? '−' : ''}${Math.abs(d.pct * 100).toFixed(0)}%)`}`;
  const vm = state.kind === 'ready' ? buildReport(state.data.accounts, state.data.txns, state.data.rates, month, today, cfg) : null;
  const shown = state.kind === 'ready' && vm && vm.categories.length === 0 && vm.incomeMinor === 0 ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{t('reports.title')}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label={t('reports.prev_month')} onPress={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft color={th.c.ink} size={24} />
        </IconButton>
        <T v="sectionTitle" accessibilityLiveRegion="polite">{`${t('reports.month')}: ${monthLabel(month)}`}</T>
        <IconButton label={t('reports.next_month')} onPress={() => month < thisMonth && setMonth(shiftMonth(month, 1))}>
          <ChevronRight color={month < thisMonth ? th.c.ink : th.c.inkTertiary} size={24} />
        </IconButton>
      </View>
      <StateView state={shown} onRetry={reload} empty={{ title: t('reports.empty.title'), body: t('reports.empty.body') }}>
        {(d) => {
          const r = buildReport(d.accounts, d.txns, d.rates, month, today, cfg);
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <Row label={t('home.income')} text={m(r.incomeMinor)} kind="income" />
                <Row label={t('home.expense')} text={m(r.expenseMinor)} kind="expense" />
                <Row label={t('home.net')} text={m(r.netMinor)} />
              </Card>
              <Card style={{ gap: th.s.ssm }}>
                <T v="cardTitle">{t('reports.vs_prev')}</T>
                {r.prevHasData ? (
                  <>
                    <Row label={t('home.income')} text={diff(r.vsPrev.income)} />
                    <Row label={t('home.expense')} text={diff(r.vsPrev.expense)} />
                    <Row label={t('home.net')} text={diff(r.vsPrev.net)} />
                  </>
                ) : (
                  <T v="secondary" color="inkTertiary">{t('reports.no_prev')}</T>
                )}
              </Card>
              <T v="sectionTitle">{t('reports.by_category')}</T>
              {r.categories.map((c) => (
                <Card key={c.categoryId} style={{ gap: th.s.sxs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T>{d.categories.find((x) => x.id === c.categoryId)?.name ?? t('txn.no_category')}</T>
                    <MoneyText text={m(c.minor)} kind="expense" />
                  </View>
                  <View accessible accessibilityLabel={`${c.pct.toFixed(0)}%`} style={{ height: 6, borderRadius: 3, backgroundColor: th.c.hairline }}>
                    <View style={{ width: `${Math.max(2, c.pct)}%`, height: 6, borderRadius: 3, backgroundColor: th.c.primary }} />
                  </View>
                  <T v="caption" color="inkTertiary">{`${c.pct.toFixed(0)}%`}</T>
                </Card>
              ))}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}

function Row({ label, text, kind }: { label: string; text: string; kind?: 'income' | 'expense' }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T color="inkSecondary">{label}</T>
      <MoneyText text={text} kind={kind} />
    </View>
  );
}
