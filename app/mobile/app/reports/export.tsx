/**
 * Mục đích: Xuất dữ liệu (REP-07) — chọn định dạng CSV hoặc PDF; xuất theo kỳ và tài khoản đang chọn ở Báo cáo.
 * Quy tắc: REP-BR-013 (gói Free tối đa N lần mỗi tháng, N từ cấu hình `plans`; tính năng tắt được bằng cờ `reportExport`).
 * Ghi chú: CSV mở bảng chia sẻ dạng văn bản; PDF dựng từ HTML bằng expo-print rồi chia sẻ tệp (cần thử trên thiết bị thật).
 * Phụ thuộc: components/reportScreen, logic/reportExport, runtime/exportQuotaPref, expo-print, expo-sharing.
 */
import { currentPlan } from '@pfm/config';
import { t, tf, type MessageKey } from '@pfm/i18n';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useState } from 'react';
import { Share } from 'react-native';
import { accountChipLabel, periodChipLabel } from '@/components/reportFilter';
import { ReportScreen, type ReportCtx } from '@/components/reportScreen';
import { Button, Card, Choice, T } from '@/components/ui';
import { localToday } from '@/logic/format';
import { filterRange } from '@/logic/periodReport';
import {
  buildCsv, buildReportHtml, exportQuota, exportRows, plainAmount, reportFileName, type ExportFormat,
  countsTowardQuota,
} from '@/logic/reportExport';
import { useRuntime } from '@/runtime/AppRuntime';
import { exportCount, recordExport } from '@/runtime/exportQuotaPref';

export default function ExportScreen() {
  const { userId, cfg } = useRuntime();
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [used, setUsed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<MessageKey>();
  const month = localToday(new Date()).slice(0, 7);
  const limit = cfg.plans[currentPlan(cfg)].maxExportsPerMonth;
  const quota = exportQuota(limit, used);
  useEffect(() => {
    if (userId) void exportCount(userId, month).then(setUsed);
  }, [userId, month]);

  const run = async (c: ReportCtx) => {
    if (!userId) return;
    setBusy(true);
    setMsg(undefined);
    try {
      // Đọc lại bộ đếm mới nhất (không tin số đang hiển thị) trước khi xuất.
      const fresh = await exportCount(userId, month);
      setUsed(fresh);
      if (!exportQuota(limit, fresh).allowed) return;
      const range = filterRange(c.f);
      const rows = exportRows(c.d.txns, c.d.accounts, c.d.categories, range, c.f.accountId, t('txn.no_category'));
      if (rows.length === 0) return void setMsg('reports.export.empty');
      const typeLabel = (x: (typeof rows)[number]['type']) => t(`txn.type.${x}` as MessageKey);
      const headers = [
        t('reports.csv.date'), t('reports.csv.type'), t('reports.col.category'), t('txn.account'),
        t('reports.csv.note'), t('reports.col.amount'), t('reports.csv.currency'),
      ];
      if (format === 'csv') {
        const shared = await Share.share({
          title: reportFileName(range, 'csv'),
          message: buildCsv(headers, rows, typeLabel, cfg),
        });
        if (!countsTowardQuota(shared.action)) return;
      } else {
        const exp = (cur: string) => cfg.currencies.find((x) => x.code === cur)?.exponent ?? 0;
        const html = buildReportHtml(
          t('reports.pdf.title'),
          `${periodChipLabel(c.f)} · ${accountChipLabel(c.f, c.d.accounts)}`,
          headers,
          rows.map((r) => ({
            cells: [r.date, typeLabel(r.type), r.category, r.account, r.note, plainAmount(r.amountMinor, exp(r.currency)), r.currency],
          })),
        );
        const file = await Print.printToFileAsync({ html });
        await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: reportFileName(range, 'pdf') });
      }
      setUsed(await recordExport(userId, month));
      setMsg('reports.export.done');
    } catch {
      setMsg('reports.export.error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ReportScreen title={t('reports.export.title')} back>
      {(c) => (
        <>
          {!cfg.featureFlags.reportExport ? (
            <T color="inkSecondary">{t('reports.export.disabled')}</T>
          ) : (
            <>
              <T v="label">{t('reports.export.format')}</T>
              <Choice
                label={t('reports.export.format')}
                value={format}
                onChange={setFormat}
                options={[
                  { value: 'csv', label: 'CSV' },
                  { value: 'pdf', label: 'PDF' },
                ]}
              />
              <Card>
                <T v="label" color="inkSecondary">{t('reports.export.range')}</T>
                <T>{periodChipLabel(c.f)}</T>
                <T v="label" color="inkSecondary">{t('reports.export.account')}</T>
                <T>{accountChipLabel(c.f, c.d.accounts)}</T>
              </Card>
              {limit !== null && (
                <T v="secondary" color="inkSecondary">{tf('reports.export.quota', { max: limit, used })}</T>
              )}
              {!quota.allowed && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t('reports.export.limit_reached')}</T>}
              {msg && (
                <T v="secondary" color={msg === 'reports.export.done' ? 'inkSecondary' : 'error'} accessibilityLiveRegion="polite">
                  {t(msg)}
                </T>
              )}
              <Button label={t('reports.export.cta')} onPress={() => void run(c)} loading={busy} disabled={!quota.allowed} />
            </>
          )}
        </>
      )}
    </ReportScreen>
  );
}
