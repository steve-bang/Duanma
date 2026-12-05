/**
 * Mục đích: biểu đồ đường có vùng tô cho lịch sử tài sản ròng (NW-02/03), kèm tóm tắt chữ cho trình đọc màn hình.
 * Quy tắc: NW-BR-007 (số liệu tính lại từ dữ liệu hiện có), GBR-013 (âm hiển thị rõ). Phụ thuộc: LineChart.
 */
import { tf } from '@pfm/i18n';
import type { NetWorthPoint } from '@pfm/domain';
import React from 'react';
import { LineChart } from '@/components/lineChart';

const mmYYYY = (ym: string) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`;

export function NetWorthLine({ hist, format }: { hist: NetWorthPoint[]; format: (v: number) => string }) {
  const values = hist.map((p) => p.netWorth.netWorthMinor);
  const first = hist[0];
  const last = hist[hist.length - 1];
  if (!first || !last) return null;
  const mid = hist[Math.floor(hist.length / 2)] ?? last;
  return (
    <LineChart
      actual={values}
      forecast={[]}
      fillActual
      todayLabel=""
      summary={tf('wealth.chart.summary', { from: mmYYYY(first.month), to: mmYYYY(last.month), a: format(values[0] ?? 0), b: format(values[values.length - 1] ?? 0) })}
      edgeLabels={[mmYYYY(first.month), hist.length > 2 ? mmYYYY(mid.month) : '', mmYYYY(last.month)]}
      height={140}
    />
  );
}
