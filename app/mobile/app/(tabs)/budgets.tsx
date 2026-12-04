/**
 * Mục đích: Ngân sách theo tháng (tab Ngân sách) — tiến độ, mức cảnh báo (chữ + màu), sửa, xóa mềm.
 * Quy tắc: BUD-BR-011 (vượt vẫn hiển thị > 100%), BUD-BR-013 (cảnh báo trùng danh mục), BUD-BR-016 (ngưỡng từ cấu hình).
 * Phụ thuộc: logic/planVm, useData, PlanService, ui.
 */
import { t, tf } from '@pfm/i18n';
import { categoryOverlaps } from '@pfm/domain';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { formatMoney, localToday } from '@/logic/format';
import { buildBudgetRows } from '@/logic/planVm';
import { monthLabel, shiftMonth } from '@/logic/reportVm';
import { Button, Card, IconButton, ProgressBar, Screen, StateView, T } from '@/components/ui';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Budgets() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, plan, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const today = localToday(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  const shown =
    state.kind === 'ready' && !state.data.budgets.some((b) => b.month === month)
      ? ({ kind: 'empty' } as const)
      : state;
  // Tháng trống mà tháng trước có ngân sách: gợi ý sao chép (ngân sách theo tháng lịch nên đầu tháng phải đặt lại).
  const prevMonth = shiftMonth(month, -1);
  const canCopy =
    state.kind === 'ready' &&
    !state.data.budgets.some((b) => b.month === month) &&
    state.data.budgets.some((b) => b.month === prevMonth);
  const copyPrev = () => {
    let n = 0;
    if (guard.run(() => (n = plan?.copyBudgets(prevMonth, month) ?? 0))) {
      bump();
      Alert.alert(n > 0 ? tf('budget.copied', { n }) : t('budget.copy_none'));
    }
  };
  const del = (id: string) =>
    Alert.alert(t('budget.delete_confirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          if (guard.run(() => plan?.deleteBudget(id))) bump();
        },
      },
    ]);
  return (
    <Screen>
      <ErrorNote error={guard.error} />
      <T v="pageTitle" accessibilityRole="header">
        {t('budget.title')}
      </T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton label={t('reports.prev_month')} onPress={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft color={th.c.ink} size={24} />
        </IconButton>
        <T v="sectionTitle" accessibilityLiveRegion="polite">{`${t('reports.month')}: ${monthLabel(month)}`}</T>
        <IconButton label={t('reports.next_month')} onPress={() => setMonth(shiftMonth(month, 1))}>
          <ChevronRight color={th.c.ink} size={24} />
        </IconButton>
      </View>
      <Button
        label={t('budget.new')}
        onPress={() => router.push({ pathname: '/budgets/edit', params: { month } })}
      />
      <StateView
        state={shown}
        onRetry={reload}
        empty={{
          title: t('budget.empty.title'),
          body: t('budget.empty.body'),
          ...(canCopy
            ? { action: { label: tf('budget.copy_prev', { month: monthLabel(prevMonth) }), onPress: copyPrev } }
            : {}),
        }}
      >
        {(d) => {
          const rows = buildBudgetRows(d.budgets, month, d.accounts, d.categories, d.txns, d.rates, today, cfg);
          const overlap = categoryOverlaps(rows.map((r) => r.budget)).size > 0;
          const levelColor = { ok: 'primary', warn: 'warning', reached: 'warning', over: 'error' } as const;
          return (
            <>
              {overlap && (
                <T v="secondary" color="warning" accessibilityLiveRegion="polite">
                  {t('budget.overlap_warn')}
                </T>
              )}
              {rows.map((r) => (
                <Card key={r.budget.id} style={{ gap: th.s.ssm }}>
                  <T v="cardTitle">
                    {r.scopeNames ? r.scopeNames.join(', ') : t('budget.scope.total')}
                  </T>
                  <ProgressBar pct={r.progress.usageRatio * 100} color={levelColor[r.level]} />
                  <T v="secondary" color={levelColor[r.level]}>
                    {`${t(`budget.level.${r.level}`)} · ${Math.round(r.progress.usageRatio * 100)}%`}
                  </T>
                  <T v="secondary" color="inkSecondary">
                    {`${t('budget.spent')}: ${m(r.progress.actualMinor)} / ${m(r.budget.amountMinor)}`}
                  </T>
                  <T v="secondary" color="inkSecondary">
                    {r.progress.overMinor > 0
                      ? `${t('budget.over')}: ${m(r.progress.overMinor)}`
                      : `${t('budget.remaining')}: ${m(r.progress.remainingMinor)}`}
                  </T>
                  {r.progress.fxNotes.length > 0 && (
                    <T v="caption" color="inkTertiary">
                      {t('budget.fx_note')}
                    </T>
                  )}
                  <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                    <View style={{ flex: 1 }}>
                      <Button
                        kind="secondary"
                        label={t('common.edit')}
                        onPress={() => router.push({ pathname: '/budgets/edit', params: { id: r.budget.id, month } })}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button kind="danger" label={t('common.delete')} onPress={() => del(r.budget.id)} />
                    </View>
                  </View>
                </Card>
              ))}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
