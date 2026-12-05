/**
 * Mục đích: khung chung của các màn Báo cáo — tiêu đề, thanh kỳ/tài khoản, trạng thái tải/lỗi, nút quay lại.
 * Quy tắc liên quan: REP-BR-001/005 (kỳ dùng chung giữa các màn), REP-BR-012 (trạng thái trống).
 * Phụ thuộc: ui, reportFilter, AppRuntime, reportFilterStore.
 */
import type { AppConfig } from '@pfm/config';
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ReportFilterBar } from '@/components/reportFilter';
import { Button, PageHeader, Screen, StateView, T } from '@/components/ui';
import { formatMoney, localToday } from '@/logic/format';
import type { ReportFilter } from '@/logic/periodReport';
import { useData, useRuntime, type Data } from '@/runtime/AppRuntime';
import { useReportFilter } from '@/runtime/reportFilterStore';

export interface ReportCtx {
  d: Data;
  f: ReportFilter;
  cfg: AppConfig;
  today: string;
  /** Định dạng tiền theo tiền tệ gốc (hoặc `currency` nếu truyền). */
  m: (minor: number, currency?: string) => string;
}

export function ReportScreen({
  title,
  back,
  empty,
  children,
}: {
  title: string;
  /** Hiện nút quay lại (các màn con). */
  back?: boolean;
  /** Điều kiện trống riêng của màn; mặc định không bao giờ trống. */
  empty?: (ctx: ReportCtx) => boolean;
  children: (ctx: ReportCtx) => React.ReactNode;
}) {
  const router = useRouter();
  const [sheet, setSheet] = useState(false);
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const f = useReportFilter();
  const today = localToday(new Date());
  const accounts = state.kind === 'ready' ? state.data.accounts : [];
  const m = (minor: number, currency = cfg.baseCurrency) => formatMoney(minor, currency, cfg);
  const shown =
    state.kind === 'ready' && empty?.({ d: state.data, f, cfg, today, m }) ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      {back ? (
        <PageHeader title={title} onBack={() => router.back()} />
      ) : (
        <T v="pageTitle" accessibilityRole="header">
          {title}
        </T>
      )}
      <ReportFilterBar accounts={accounts} open={sheet} onOpenChange={setSheet} />
      {shown.kind === 'empty' ? (
        <>
          <T v="sectionTitle" accessibilityRole="header">{t('reports.empty.title')}</T>
          <T color="inkSecondary">{t('reports.empty.body')}</T>
          <Button label={t('reports.empty.add')} onPress={() => router.push('/(tabs)/add')} />
          <Button kind="secondary" label={t('reports.empty.change')} onPress={() => setSheet(true)} />
        </>
      ) : (
        <StateView state={shown} onRetry={reload} empty={{ title: t('reports.empty.title'), body: t('reports.empty.body') }}>
          {(d) => children({ d, f, cfg, today, m })}
        </StateView>
      )}
    </Screen>
  );
}
