/**
 * Mục đích: Thu chi theo thời gian (REP-03) — 6 tháng gần nhất: biểu đồ cột nhóm Thu/Chi và bảng cùng số liệu.
 * Quy tắc: REP-BR-002/003/008 (khoảng 6 tháng, bảng đối chiếu), báo cáo theo tài khoản giữ nguyên tiền tệ (REP-BR-006).
 * Phụ thuộc: components/reportScreen, ui (GroupedBarChart), logic/periodReport.
 */
import { t, tf } from '@pfm/i18n';
import React from 'react';
import { ReportScreen, type ReportCtx } from '@/components/reportScreen';
import { Card, GroupedBarChart, T, TableRow } from '@/components/ui';
import { formatMillions, monthlyFlows } from '@/logic/periodReport';

const MONTHS = 6;

export default function Trend() {
  const flows = (c: ReportCtx) => monthlyFlows(c.d.accounts, c.d.txns, c.d.rates, c.f.accountId, MONTHS, c.today, c.cfg);
  return (
    <ReportScreen title={t('reports.trend.title')} back>
      {(c) => {
        const { currency, months } = flows(c);
        const exp = c.cfg.currencies.find((x) => x.code === currency)?.exponent ?? 0;
        const tr = (v: number) => `${formatMillions(v, exp)} tr`;
        const label = (mk: string) => `${mk.slice(5, 7)}/${mk.slice(0, 4)}`;
        return (
          <>
            <T color="inkSecondary">{t('reports.trend.sub')}</T>
            <Card>
              <GroupedBarChart
                title={t('reports.trend.title')}
                data={months.map((x) => ({ label: x.month.slice(5, 7), values: [x.incomeMinor, x.expenseMinor] }))}
                series={[
                  { name: t('reports.col.income'), color: 'income' },
                  { name: t('reports.col.expense'), color: 'expense' },
                ]}
                format={tr}
              />
            </Card>
            <TableRow cells={[t('reports.col.month'), t('reports.col.income'), t('reports.col.expense')]} head />
            {[...months].reverse().map((x) => (
              <TableRow key={x.month} cells={[label(x.month), tr(x.incomeMinor), tr(x.expenseMinor)]} />
            ))}
            <T v="secondary" color="inkTertiary">{tf('reports.trend.unit', { cur: currency })}</T>
          </>
        );
      }}
    </ReportScreen>
  );
}
