/**
 * Mục đích: Trang chủ — tổng số dư, thu/chi/ròng tháng này, danh sách tài khoản; ẩn/hiện số dư.
 * Quy tắc: DASH-BR-001..010 (số liệu dùng công thức chung), CUR-BR-007 (ghi chú tỷ giá).
 * Phụ thuộc: useData, buildHome, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { CalendarDays, ChevronDown, ChevronRight, Eye, EyeOff, Plus } from 'lucide-react-native';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { HomeForecastCard, HomeUpcomingCard } from '@/components/forecastBlocks';
import { FamilyHome, ViewModeChip } from '@/components/familyHome';
import { RecentRowsCard } from '@/components/recentRowsCard';
import { buildHome, homeBudget, recentRows } from '@/logic/homeVm';
import { buildFilteredReport } from '@/logic/periodReport';
import { FilterSheet, periodChipLabel } from '@/components/reportFilter';
import { useReportFilter } from '@/runtime/reportFilterStore';
import { buildPending } from '@/logic/recurringVm';
import { budgetAlerts, buildBudgetRows } from '@/logic/planVm';
import { formatMoney, localToday } from '@/logic/format';
import { readyOrEmpty } from '@/logic/screenState';
import {
  Card,
  Fab,
  IconButton,
  MoneyText,
  ProgressBar,
  Screen,
  StateView,
  T,
} from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { setHideBalances, useHideBalances } from '@/runtime/privacyPref';
import { useViewMode } from '@/runtime/viewModePref';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function HomeScreen() {
  const { cfg, family } = useRuntime();
  const { state, reload } = useData();
  const mode = useViewMode();
  const familyName = family?.view()?.group.name;
  const th = useTheme();
  const router = useRouter();
  const hide = useHideBalances();
  const filter = useReportFilter();
  const [sheet, setSheet] = useState(false);
  const shown = useMemo(
    () =>
      state.kind === 'ready'
        ? readyOrEmpty(state.data, state.data.accounts.filter((a) => !a.archived).length === 0)
        : state,
    [state],
  );
  const m = (v: number, cur = cfg.baseCurrency) => formatMoney(v, cur, cfg, hide);
  if (familyName && mode === 'family') return <FamilyHome />;
  return (
    <Screen
      fab={
        <Fab label={t('tab.add')} onPress={() => router.push('/(tabs)/add')}>
          <Plus color={th.c.onPrimary} size={28} />
        </Fab>
      }
    >
      <StateView
        state={shown}
        onRetry={reload}
        empty={{
          title: t('home.empty.title'),
          body: t('home.empty.body'),
          action: { label: t('account.new'), onPress: () => router.push('/accounts/new') },
        }}
      >
        {(d) => {
          const pendingCount = buildPending(d.rules, d.occurrences).length;
          const today = localToday(new Date());
          const alerts = budgetAlerts(
            buildBudgetRows(
              d.budgets,
              today.slice(0, 7),
              d.accounts,
              d.categories,
              d.txns,
              d.rates,
              today,
              cfg,
            ),
          ).slice(0, 3);
          const h = buildHome(d.accounts, d.txns, d.assets, d.liabilities, d.rates, today, cfg);
          // Thu/Chi theo kỳ chung với Báo cáo (chỉ lấy kỳ, không lọc tài khoản); ngân sách chỉ hiện khi xem theo một tháng.
          const pf = { ...filter, accountId: undefined };
          const rep = buildFilteredReport(d.accounts, d.txns, d.rates, pf, today, cfg);
          const budget =
            pf.kind === 'month'
              ? homeBudget(
                  buildBudgetRows(
                    d.budgets,
                    pf.anchor,
                    d.accounts,
                    d.categories,
                    d.txns,
                    d.rates,
                    today,
                    cfg,
                  ),
                )
              : null;
          const recent = recentRows(
            d.txns,
            d.accounts,
            d.categories,
            today,
            cfg.home.recentCount,
            cfg,
          );
          return (
            <>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: th.s.ssm,
                }}
              >
                <T v="pageTitle" accessibilityRole="header">
                  {t('tab.home')}
                </T>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t('home.period')}: ${periodChipLabel(pf)}`}
                  onPress={() => setSheet(true)}
                  style={{
                    minHeight: MIN_TOUCH,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: th.s.sxs,
                    paddingHorizontal: th.s.smd,
                    borderRadius: th.r.pill,
                    borderWidth: 1,
                    borderColor: th.c.borderControl,
                    backgroundColor: th.c.surface,
                  }}
                >
                  <CalendarDays color={th.c.inkSecondary} size={16} />
                  <T v="secondary">{periodChipLabel(pf)}</T>
                  <ChevronDown color={th.c.inkSecondary} size={16} />
                </Pressable>
              </View>
              {familyName && <ViewModeChip groupName={familyName} />}
              <FilterSheet
                visible={sheet}
                onClose={() => setSheet(false)}
                accounts={d.accounts}
                showAccount={false}
                note={t('home.period_note')}
              />
              <Card>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <T v="label" color="inkSecondary">
                    {t('home.total_balance')}
                  </T>
                  <IconButton
                    label={hide ? t('home.show_balance') : t('home.hide_balance')}
                    onPress={() => void setHideBalances(!hide)}
                  >
                    {hide ? (
                      <EyeOff color={th.c.inkSecondary} size={20} />
                    ) : (
                      <Eye color={th.c.inkSecondary} size={20} />
                    )}
                  </IconButton>
                </View>
                <MoneyText v="amountLg" text={m(h.totalBalanceMinor)} />
                {h.notes.length > 0 && (
                  <T v="caption" color="inkTertiary">
                    {t('home.fx_note')}
                  </T>
                )}
                {new Set(d.accounts.filter((a) => !a.archived).map((a) => a.currency)).size > 1 && (
                  <Pressable accessibilityRole="link" onPress={() => router.push('/currency-total')} style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}>
                    <T v="caption" color="primary">
                      {tf('home.fx_detail', { n: new Set(d.accounts.filter((a) => !a.archived).map((a) => a.currency)).size })}
                    </T>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={tf('home.accounts_link', { n: h.accounts.length })}
                  onPress={() => router.push('/accounts')}
                  style={{
                    minHeight: MIN_TOUCH,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: th.s.sxs,
                  }}
                >
                  <T v="secondary" color="primary">
                    {tf('home.accounts_link', { n: h.accounts.length })}
                  </T>
                  <ChevronRight color={th.c.primary} size={16} />
                </Pressable>
              </Card>
              <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                <FlowCard
                  kind="income"
                  label={t('home.income')}
                  text={m(rep.incomeMinor, rep.currency)}
                />
                <FlowCard
                  kind="expense"
                  label={t('home.expense')}
                  text={m(rep.expenseMinor, rep.currency)}
                />
              </View>
              <HomeUpcomingCard d={d} />
              <HomeForecastCard d={d} hide={hide} />
              {budget && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('home.budget.title')}
                  onPress={() => router.push('/(tabs)/budgets')}
                  style={{ minHeight: MIN_TOUCH }}
                >
                  <Card style={{ gap: th.s.ssm }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T v="cardTitle">{t('home.budget.title')}</T>
                      <T
                        v="cardTitle"
                        color={budget.level === 'over' ? 'error' : 'ink'}
                      >{`${budget.pct}%`}</T>
                    </View>
                    <ProgressBar
                      pct={Math.min(100, budget.pct)}
                      color={
                        budget.level === 'over'
                          ? 'error'
                          : budget.level === 'ok'
                            ? 'primary'
                            : 'warning'
                      }
                    />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <T
                        v="secondary"
                        color="inkSecondary"
                      >{`${t('home.budget.spent')} ${m(budget.spentMinor)}`}</T>
                      <T v="secondary" color={budget.remainingMinor < 0 ? 'error' : 'inkSecondary'}>
                        {budget.remainingMinor < 0
                          ? `${t('home.budget.over')} ${m(-budget.remainingMinor)}`
                          : `${t('home.budget.remaining')} ${m(budget.remainingMinor)}`}
                      </T>
                    </View>
                  </Card>
                </Pressable>
              )}
              {alerts.length > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('budget.alert.title')}
                  onPress={() => router.push('/(tabs)/budgets')}
                  style={{ minHeight: 44 }}
                >
                  <Card style={{ gap: th.s.ssm }}>
                    <T v="cardTitle">{t('budget.alert.title')}</T>
                    {alerts.map((r) => (
                      <T
                        key={r.budget.id}
                        v="secondary"
                        color={r.level === 'over' ? 'error' : 'warning'}
                      >
                        {`${tf('budget.alert.crossed', {
                          name: r.scopeNames ? r.scopeNames.join(', ') : t('budget.alert.total'),
                          pct: Math.round(r.progress.usageRatio * 100),
                        })} · ${t(`budget.level.${r.level}`)}`}
                      </T>
                    ))}
                  </Card>
                </Pressable>
              )}
              {pendingCount > 0 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${pendingCount} ${t('recurring.pending_banner')}`}
                  onPress={() => router.push('/recurring')}
                  style={{ minHeight: 44 }}
                >
                  <Card>
                    <T color="primary">{`${pendingCount} ${t('recurring.pending_banner')}`}</T>
                  </Card>
                </Pressable>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('home.networth')}
                onPress={() => router.push('/wealth')}
                style={{ minHeight: 44 }}
              >
                <Card style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T color="inkSecondary">{t('home.networth')}</T>
                  <MoneyText text={m(h.netWorthMinor)} />
                </Card>
              </Pressable>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <T v="sectionTitle" accessibilityRole="header">
                  {t('home.recent')}
                </T>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={t('home.see_all')}
                  onPress={() => router.push('/(tabs)/activity')}
                  style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}
                >
                  <T v="secondary" color="primary">
                    {t('home.see_all')}
                  </T>
                </Pressable>
              </View>
              {recent.length === 0 ? (
                <T color="inkSecondary">{t('home.recent.empty')}</T>
              ) : (
                <RecentRowsCard rows={recent} hide={hide} onPress={() => router.push('/(tabs)/activity')} />
              )}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}

function FlowCard({
  kind,
  label,
  text,
}: {
  kind: 'income' | 'expense';
  label: string;
  text: string;
}) {
  const th = useTheme();
  const Icon = kind === 'income' ? ArrowDownLeft : ArrowUpRight;
  return (
    <Card style={{ flex: 1, gap: th.s.ssm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm }}>
        <View
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: kind === 'income' ? th.c.incomeTint : th.c.expenseTint,
          }}
        >
          <Icon color={kind === 'income' ? th.c.income : th.c.expense} size={16} />
        </View>
        <T v="secondary" color="inkSecondary">
          {label}
        </T>
      </View>
      <MoneyText v="cardTitle" text={text} kind={kind} />
    </Card>
  );
}
