/**
 * Mục đích: Dòng tiền ròng (REP-04) — 6 tháng gần nhất: biểu đồ cột có dấu và bảng Thu/Chi/Ròng.
 * Quy tắc: REP-BR-007 (ròng = thu − chi, chuyển khoản không tính), REP-BR-014 (giá trị âm hiển thị rõ), REP-BR-003.
 * Phụ thuộc: components/reportScreen, ui (BarChart), logic/periodReport.
 */
import { t, tf } from '@pfm/i18n';
import React from 'react';
import { ReportScreen, type ReportCtx } from '@/components/reportScreen';
import { BarChart, Card, MoneyText, T, TableRow } from '@/components/ui';
import { formatMillions, monthlyFlows } from '@/logic/periodReport';

const MONTHS = 6;

export default function Cashflow() {
  const flows = (c: ReportCtx) => monthlyFlows(c.d.accounts, c.d.txns, c.d.rates, c.f.accountId, MONTHS, c.today, c.cfg);
  return (
    <ReportScreen title={t('reports.cashflow.title')} back>
      {(c) => {
        const { currency, months } = flows(c);
        const exp = c.cfg.currencies.find((x) => x.code === currency)?.exponent ?? 0;
        const sign = (v: number) => (v > 0 ? '+' : '');
        const mil = (v: number) => `${sign(v)}${formatMillions(v, exp)}`;
        const cur = months[months.length - 1];
        const label = (mk: string) => `${mk.slice(5, 7)}/${mk.slice(0, 4)}`;
        return (
          <>
            <T color="inkSecondary">{t('reports.cashflow.sub')}</T>
            {cur && (
              <Card>
                <T v="label" color="inkSecondary">{`${t('reports.kind.month')} ${label(cur.month)}`}</T>
                <MoneyText text={`${sign(cur.netMinor)}${c.m(cur.netMinor, currency)}`} v="sectionTitle" />
                <T v="secondary" color="inkSecondary">{t('reports.net.hint')}</T>
              </Card>
            )}
            <Card>
              <BarChart
                title={t('reports.cashflow.title')}
                data={months.map((x) => ({ label: x.month.slice(5, 7), value: x.netMinor }))}
                format={(v) => `${mil(v)} tr`}
              />
            </Card>
            <TableRow head cells={[t('reports.col.month'), t('reports.col.income'), t('reports.col.expense'), t('reports.col.net')]} />
            {[...months].reverse().map((x) => (
              <TableRow key={x.month} cells={[label(x.month), formatMillions(x.incomeMinor, exp), formatMillions(x.expenseMinor, exp), mil(x.netMinor)]} />
            ))}
            <T v="secondary" color="inkTertiary">{tf('reports.cashflow.unit', { cur: currency })}</T>
          </>
        );
      }}
    </ReportScreen>
  );
}
