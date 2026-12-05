/**
 * Mục đích: Chi theo danh mục (REP-02a/b) — dạng Biểu đồ và dạng Bảng cùng số liệu; chạm một danh mục để xem giao dịch (REP-06).
 * Quy tắc: REP-BR-003 (biểu đồ và bảng khớp nhau), REP-BR-005, REP-BR-009 (tổng chi đã trừ hoàn tiền).
 * Phụ thuộc: components/reportScreen, ui, logic/periodReport.
 */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ReportScreen, type ReportCtx } from '@/components/reportScreen';
import { Card, Choice, MoneyText, T, TableRow } from '@/components/ui';
import { categoryLook } from '@/logic/categoryStyle';
import { buildFilteredReport } from '@/logic/periodReport';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function Categories() {
  const router = useRouter();
  const th = useTheme();
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const report = (c: ReportCtx) => buildFilteredReport(c.d.accounts, c.d.txns, c.d.rates, c.f, c.today, c.cfg);
  return (
    <ReportScreen title={t('reports.cat.title')} back empty={(c) => report(c).categories.length === 0}>
      {(c) => {
        const r = report(c);
        const m = (v: number) => c.m(v, r.currency);
        const name = (id: string) => c.d.categories.find((k) => k.id === id)?.name ?? t('txn.no_category');
        const color = (id: string) => {
          const k = c.d.categories.find((x) => x.id === id);
          return k ? categoryLook(k, c.cfg).color : th.c.inkSecondary;
        };
        const maxMinor = Math.max(1, ...r.categories.map((x) => x.minor));
        const open = (id: string) => router.push({ pathname: '/reports/category/[id]', params: { id } });
        return (
          <>
            <Choice
              label={t('reports.cat.view')}
              value={view}
              onChange={setView}
              options={[
                { value: 'chart', label: t('reports.cat.chart') },
                { value: 'table', label: t('reports.cat.table') },
              ]}
            />
            <Card>
              <T v="label" color="inkSecondary">{t('reports.cat.total_net')}</T>
              <MoneyText text={m(r.expenseMinor)} kind="expense" v="sectionTitle" />
            </Card>
            {view === 'chart' ? (
              <>
                <View
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={r.categories.map((x) => `${name(x.categoryId)} ${x.pct.toFixed(0)}%`).join(', ')}
                  style={{ flexDirection: 'row', height: 14, gap: 2 }}
                >
                  {r.categories.map((x) => (
                    <View key={x.categoryId} style={{ flex: x.minor, backgroundColor: color(x.categoryId), borderRadius: 3 }} />
                  ))}
                </View>
                <Card style={{ padding: 0, overflow: 'hidden' }}>
                  {r.categories.map((x, k) => (
                    <Pressable
                      key={x.categoryId}
                      accessibilityRole="button"
                      accessibilityLabel={`${name(x.categoryId)}: ${m(x.minor)}, ${x.pct.toFixed(0)}%`}
                      onPress={() => open(x.categoryId)}
                      style={{ minHeight: MIN_TOUCH + 12, padding: th.s.smd, gap: th.s.sxs, justifyContent: 'center', borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: th.s.ssm }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, flexShrink: 1 }}>
                          <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color(x.categoryId) }} />
                          <T style={{ flexShrink: 1 }}>{name(x.categoryId)}</T>
                        </View>
                        <MoneyText text={m(x.minor)} kind="expense" />
                      </View>
                      <View style={{ height: 8, borderRadius: 4, backgroundColor: th.c.hairline }}>
                        <View style={{ width: `${Math.max(2, (x.minor / maxMinor) * 100)}%`, height: 8, borderRadius: 4, backgroundColor: color(x.categoryId) }} />
                      </View>
                    </Pressable>
                  ))}
                </Card>
                {r.refundSurplusMinor > 0 && (
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T color="inkSecondary">{t('reports.cat.refund_surplus')}</T>
                    <MoneyText text={`−${m(r.refundSurplusMinor)}`} kind="income" />
                  </View>
                )}
                <T v="secondary" color="inkTertiary">{t('reports.cat.hint')}</T>
              </>
            ) : (
              <>
                <TableRow cells={[t('reports.col.category'), t('reports.col.amount'), t('reports.col.share')]} head />
                {r.categories.map((x) => (
                  <Pressable
                    key={x.categoryId}
                    accessibilityRole="button"
                    onPress={() => open(x.categoryId)}
                    style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}
                  >
                    <TableRow cells={[name(x.categoryId), m(x.minor), `${x.pct.toFixed(0)}%`]} />
                  </Pressable>
                ))}
                {r.refundSurplusMinor > 0 && (
                  <TableRow cells={[t('reports.cat.refund_surplus'), `−${m(r.refundSurplusMinor)}`, '']} />
                )}
                <TableRow cells={[t('reports.col.total'), m(r.expenseMinor), '']} head />
                <T v="secondary" color="inkTertiary">{t('reports.cat.table_note')}</T>
              </>
            )}
          </>
        );
      }}
    </ReportScreen>
  );
}
