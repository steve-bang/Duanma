/**
 * Mục đích: Báo cáo — tổng quan (REP-01): thu, chi, dòng tiền ròng, so sánh kỳ trước, top danh mục, số dư cuối kỳ và lối vào REP-02..07.
 * Quy tắc: REP-BR-001/007/009 (hoàn tiền trừ vào chi; chuyển khoản không tính thu chi), REP-BR-012 (trống), so sánh kỳ không chia cho 0.
 * Phụ thuộc: logic/periodReport, components/reportScreen, reportFilter, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Pressable, View } from 'react-native';
import { ReportScreen, type ReportCtx } from '@/components/reportScreen';
import { Card, MoneyText, T } from '@/components/ui';
import { formatMoney } from '@/logic/format';
import { buildFilteredReport } from '@/logic/periodReport';
import { MIN_TOUCH, useTheme } from '@/theme';

const TOP = 3;

export default function Reports() {
  const router = useRouter();
  const th = useTheme();
  const hide = useHideBalances();
  const report = (c: ReportCtx) => buildFilteredReport(c.d.accounts, c.d.txns, c.d.rates, c.f, c.today, c.cfg);
  const isEmpty = (c: ReportCtx) => {
    const r = report(c);
    return r.incomeMinor === 0 && r.expenseMinor === 0 && r.categories.length === 0;
  };
  // Dấu và phần trăm đi kèm màu để không chỉ dựa vào màu.
  const diff = (m: (v: number) => string, d: { delta: number; pct: number | null }) =>
    `${d.delta > 0 ? '+' : d.delta < 0 ? '−' : ''}${m(Math.abs(d.delta))}${d.pct === null ? '' : ` (${d.pct > 0 ? '+' : d.pct < 0 ? '−' : ''}${Math.abs(d.pct * 100).toFixed(0)}%)`}`;
  const row = (label: string, text: string, kind?: 'income' | 'expense') => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T color="inkSecondary">{label}</T>
      <MoneyText text={text} kind={kind} />
    </View>
  );
  const link = (label: string, path: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push(path as never)}
      style={{ minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
    >
      <T>{label}</T>
      <ChevronRight color={th.c.inkSecondary} size={20} />
    </Pressable>
  );
  return (
    <ReportScreen title={t('reports.title')} empty={isEmpty}>
      {(c) => {
        const r = report(c);
        const m = (v: number) => c.m(v, r.currency);
        const mb = (v: number) => formatMoney(v, r.currency, c.cfg, hide);
        const kind = c.f.kind === 'custom' ? 'month' : c.f.kind;
        return (
          <>
            <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
              <Card style={{ flex: 1 }}>
                <T v="label" color="inkSecondary">{t('reports.income')}</T>
                <MoneyText text={m(r.incomeMinor)} kind="income" v="cardTitle" />
              </Card>
              <Card style={{ flex: 1 }}>
                <T v="label" color="inkSecondary">{t('reports.expense')}</T>
                <MoneyText text={m(r.expenseMinor)} kind="expense" v="cardTitle" />
              </Card>
            </View>
            <Card>
              <T v="label" color="inkSecondary">{t('reports.net.full')}</T>
              <MoneyText text={`${r.netMinor > 0 ? '+' : ''}${m(r.netMinor)}`} v="sectionTitle" />
            </Card>

            {c.f.kind !== 'custom' && (
              <Card style={{ gap: th.s.ssm }}>
                <T v="cardTitle">{t(`reports.vs_prev.${kind}` as never)}</T>
                {r.prevHasData ? (
                  <>
                    {row(t('home.income'), diff(m, r.vsPrev.income))}
                    {row(t('home.expense'), diff(m, r.vsPrev.expense))}
                    {row(t('home.net'), diff(m, r.vsPrev.net))}
                  </>
                ) : (
                  <T v="secondary" color="inkTertiary">{t(`reports.no_prev.${kind}` as never)}</T>
                )}
              </Card>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="sectionTitle" accessibilityRole="header">{t('reports.by_category')}</T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('reports.see_all')}
                onPress={() => router.push('/reports/categories' as never)}
                style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}
              >
                <T color="primary">{t('reports.see_all')}</T>
              </Pressable>
            </View>
            {r.categories.slice(0, TOP).map((x) => (
              <Pressable
                key={x.categoryId}
                accessibilityRole="button"
                accessibilityLabel={`${c.d.categories.find((k) => k.id === x.categoryId)?.name ?? t('txn.no_category')}: ${m(x.minor)}`}
                onPress={() => router.push({ pathname: '/reports/category/[id]', params: { id: x.categoryId } })}
                style={{ minHeight: MIN_TOUCH, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
              >
                <T>{c.d.categories.find((k) => k.id === x.categoryId)?.name ?? t('txn.no_category')}</T>
                <MoneyText text={m(x.minor)} kind="expense" />
              </Pressable>
            ))}

            <Card style={{ gap: th.s.sxs }}>
              <T v="label" color="inkSecondary">{t('reports.balance.title')}</T>
              <T v="secondary" color="inkSecondary">{tf('reports.balance.end', { n: r.accountCount })}</T>
              <MoneyText text={mb(r.endBalanceMinor)} v="sectionTitle" />
              {row(t('reports.bridge.start'), mb(r.startBalanceMinor))}
              {row(t('reports.bridge.net'), `${r.netMinor > 0 ? '+' : ''}${m(r.netMinor)}`)}
              {r.otherMinor !== 0 &&
                row(t('reports.bridge.other'), `${r.otherMinor > 0 ? '+' : ''}${m(r.otherMinor)}`)}
            </Card>
            <T v="secondary" color="inkTertiary">{t('reports.balance.note')}</T>

            <Card>
              {link(t('reports.link.trend'), '/reports/trend')}
              {link(t('reports.link.cashflow'), '/reports/cashflow')}
              {c.cfg.featureFlags.reportExport ? link(t('reports.export.cta'), '/reports/export') : null}
            </Card>
          </>
        );
      }}
    </ReportScreen>
  );
}
