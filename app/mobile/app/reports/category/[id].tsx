/**
 * Mục đích: Giao dịch từ biểu đồ (REP-06) — danh sách chi và hoàn tiền của một danh mục trong kỳ, nhóm theo ngày.
 * Quy tắc: REP-BR-009 (hoàn tiền hiển thị dương và đã trừ vào tổng chi), REP-BR-003 (tổng khớp biểu đồ); chạm một dòng để xem/sửa (ACT-04).
 * Phụ thuộc: components/reportScreen, logic/reportDrill, logic/txnRow, domain.categoryTxns.
 */
import { categoryTxns } from '@pfm/domain';
import { t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { ReportScreen } from '@/components/reportScreen';
import { Card, MoneyText, T } from '@/components/ui';
import { formatDate } from '@/logic/format';
import { filterRange, scopeToAccount } from '@/logic/periodReport';
import { dayMonth, drillTotals, groupByDate, weekdayOf } from '@/logic/reportDrill';
import { describeTxn } from '@/logic/txnRow';
import { MIN_TOUCH } from '@/theme';

export default function CategoryDrill() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return (
    <ReportScreen title={t('reports.cat.title')} back>
      {(c) => {
        const cat = c.d.categories.find((k) => k.id === id);
        const list = categoryTxns(scopeToAccount(c.d.txns, c.f.accountId), filterRange(c.f), String(id));
        const tot = drillTotals(list);
        const heading = (date: string) =>
          date === c.today
            ? `${t('reports.drill.today')} · ${dayMonth(date)}`
            : `${t(`weekday.${weekdayOf(date)}` as MessageKey)} · ${dayMonth(date)}`;
        return (
          <>
            <T v="sectionTitle" accessibilityRole="header">{cat?.name ?? t('txn.no_category')}</T>
            <Card>
              <T v="label" color="inkSecondary">{tf('reports.drill.total', { n: tot.count })}</T>
              <MoneyText text={`−${c.m(Math.abs(tot.netExpenseMinor))}`} kind="expense" v="sectionTitle" />
            </Card>
            {list.length === 0 ? <T color="inkSecondary">{t('reports.drill.empty')}</T> : null}
            {groupByDate(list).map((g) => (
              <View key={g.date} style={{ gap: 4 }}>
                <T v="label" color="inkSecondary" accessibilityRole="header">{heading(g.date)}</T>
                {g.items.map((x) => {
                  const row = describeTxn(x, c.d.accounts, c.d.categories, c.cfg);
                  return (
                    <Pressable
                      key={x.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${x.description ?? row.subtitle}, ${row.amountText}, ${formatDate(x.date)}`}
                      onPress={() => router.push({ pathname: '/txn/detail', params: { id: x.id } })}
                      style={{ minHeight: MIN_TOUCH, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                    >
                      <View style={{ flex: 1 }}>
                        <T>{x.description || row.subtitle}</T>
                        <T v="secondary" color="inkSecondary">{row.subtitle}</T>
                      </View>
                      <MoneyText text={row.amountText} kind={row.kind} />
                    </Pressable>
                  );
                })}
              </View>
            ))}
            {tot.hasRefund ? <T v="secondary" color="inkTertiary">{t('reports.drill.refund_note')}</T> : null}
          </>
        );
      }}
    </ReportScreen>
  );
}
