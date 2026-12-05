/**
 * Mục đích: Ngân sách theo tháng (tab Ngân sách) — thẻ ngân sách tổng, danh sách theo danh mục, nhãn mức (chữ + màu); chạm một ngân sách để sửa/xóa mềm (màn sửa).
 * Quy tắc: BUD-BR-011 (vượt vẫn hiển thị > 100%), BUD-BR-013 (cảnh báo trùng danh mục), BUD-BR-016 (ngưỡng từ cấu hình).
 * Phụ thuộc: logic/planVm, logic/budgetVm, components/budgetCards, useData, PlanService, ui.
 */
import { t, tf } from '@pfm/i18n';
import { categoryOverlaps } from '@pfm/domain';
import { Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { formatMoney, localToday } from '@/logic/format';
import { budgetOverview, daysLeftInMonth, monthSpanLabel } from '@/logic/budgetVm';
import { buildBudgetRows } from '@/logic/planVm';
import { monthLabel, shiftMonth } from '@/logic/reportVm';
import { BudgetItemsCard, BudgetTotalCard, MonthChip, MonthSheet } from '@/components/budgetCards';
import { IconButton, Screen, StateView, T } from '@/components/ui';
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
  const [pick, setPick] = useState(false);
  const months = Array.from({ length: cfg.budgetMonths.back + cfg.budgetMonths.ahead + 1 }, (_, i) =>
    shiftMonth(today.slice(0, 7), cfg.budgetMonths.ahead - i),
  );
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
  return (
    <Screen>
      <ErrorNote error={guard.error} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T v="pageTitle" accessibilityRole="header">
          {t('budget.title')}
        </T>
        <IconButton label={t('budget.new')} onPress={() => router.push({ pathname: '/budgets/edit', params: { month } })}>
          <Plus color={th.c.ink} size={24} />
        </IconButton>
      </View>
      <MonthChip month={month} span={monthSpanLabel(month)} onPress={() => setPick(true)} />
      <MonthSheet
        visible={pick}
        months={months}
        value={month}
        onClose={() => setPick(false)}
        onPick={(m) => {
          setMonth(m);
          setPick(false);
        }}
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
          const ov = budgetOverview(rows, d.categories, cfg);
          const edit = (id: string) => router.push({ pathname: '/budgets/edit', params: { id, month } });
          return (
            <>
              {overlap && (
                <T v="secondary" color="warning" accessibilityLiveRegion="polite">
                  {t('budget.overlap_warn')}
                </T>
              )}
              {ov.total && (
                <BudgetTotalCard item={ov.total} money={m} daysLeft={daysLeftInMonth(month, today)} onPress={() => edit(ov.total!.id)} />
              )}
              {ov.items.length > 0 && (
                <>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T v="secondary" color="inkSecondary">{t('budget.by_category')}</T>
                    <T v="secondary" color="inkSecondary">{tf('budget.count', { n: ov.items.length })}</T>
                  </View>
                  <BudgetItemsCard items={ov.items} money={m} onPress={edit} />
                </>
              )}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
