/**
 * Mục đích: Trang chủ — tổng số dư, thu/chi/ròng tháng này, danh sách tài khoản; ẩn/hiện số dư.
 * Quy tắc: DASH-BR-001..010 (số liệu dùng công thức chung), CUR-BR-007 (ghi chú tỷ giá).
 * Phụ thuộc: useData, buildHome, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Eye, EyeOff, Plus } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { buildHome } from '@/logic/homeVm';
import { buildPending } from '@/logic/recurringVm';
import { budgetAlerts, buildBudgetRows } from '@/logic/planVm';
import { formatMoney, localToday } from '@/logic/format';
import { readyOrEmpty } from '@/logic/screenState';
import { Card, Fab, IconButton, MoneyText, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { setHideBalances, useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function HomeScreen() {
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const th = useTheme();
  const router = useRouter();
  const hide = useHideBalances();
  const shown = useMemo(
    () =>
      state.kind === 'ready'
        ? readyOrEmpty(state.data, state.data.accounts.filter((a) => !a.archived).length === 0)
        : state,
    [state],
  );
  const m = (v: number, cur = cfg.baseCurrency) => formatMoney(v, cur, cfg, hide);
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
            buildBudgetRows(d.budgets, today.slice(0, 7), d.accounts, d.categories, d.txns, d.rates, today, cfg),
          ).slice(0, 3);
          const h = buildHome(
            d.accounts,
            d.txns,
            d.assets,
            d.liabilities,
            d.rates,
            localToday(new Date()),
            cfg,
          );
          return (
            <>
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
              </Card>
              <Card style={{ gap: th.s.ssm }}>
                <T v="cardTitle">{t('home.this_month')}</T>
                <Row label={t('home.income')} text={m(h.incomeMinor)} kind="income" />
                <Row label={t('home.expense')} text={m(h.expenseMinor)} kind="expense" />
                <Row label={t('home.net')} text={m(h.netMinor)} />
              </Card>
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
                      <T key={r.budget.id} v="secondary" color={r.level === 'over' ? 'error' : 'warning'}>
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
              <T v="sectionTitle">{t('home.accounts')}</T>
              {h.accounts.map(({ account, balanceMinor }) => (
                <Card
                  key={account.id}
                  style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 44 }}
                >
                  <T>{account.name}</T>
                  <MoneyText text={m(balanceMinor, account.currency)} />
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
