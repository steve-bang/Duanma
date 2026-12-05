/**
 * Mục đích: Chi tiết quy tắc định kỳ (REC-05) + hộp Tạm dừng (REC-07): thẻ tổng quan, các dòng thông tin, lịch sử, Sửa/Tạm dừng/Tiếp tục.
 * Quy tắc: REC-BR-005 (sửa chỉ áp dụng lần sau), REC-BR-006 (tạm dừng/kết thúc). Phụ thuộc: RecurringService, logic/recurringVm, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { moneyKind } from '@/logic/recurringVm';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ErrorNote, useActionError } from '@/components/actionError';
import { BottomSheet } from '@/components/sheet';
import { StatusTag } from '@/components/statusTag';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { freqText } from '@/logic/recurringLabel';
import { buildHistory } from '@/logic/recurringHistory';
import { buildRuleRows } from '@/logic/recurringVm';
import { Button, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function RecurringDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, recurring, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [pauseOpen, setPauseOpen] = useState(false);
  return (
    <Screen>
      <PageHeader title={t('recurring.detail.title')} onBack={() => router.back()} />
      <ErrorNote error={guard.error} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const r = d.rules.find((x) => x.id === id);
          if (!r) return <T color="inkSecondary">{t('recurring.tab_empty')}</T>;
          const acc = d.accounts.find((a) => a.id === r.accountId);
          const cat = d.categories.find((c) => c.id === r.categoryId);
          const cur = acc?.currency ?? cfg.baseCurrency;
          const next = buildRuleRows([r], localToday(new Date()))[0]?.nextDue;
          const hist = buildHistory(d.occurrences, r.id);
          const act = (a: 'pause' | 'resume' | 'end') => {
            if (guard.run(() => recurring?.setRuleStatus(r.id, a))) {
              setPauseOpen(false);
              bump();
            }
          };
          const row = (label: string, value: string, first = false) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: th.s.smd, borderTopWidth: first ? 0 : 1, borderTopColor: th.c.hairline }}>
              <T color="inkSecondary">{label}</T>
              <T style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
            </View>
          );
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                  <StatusTag tone={r.status === 'active' ? 'success' : r.status === 'paused' ? 'warning' : 'neutral'} text={t(`recurring.status.${r.status}`)} />
                  {r.kind === 'debt' && <StatusTag tone="warning" text={t('recurring.debt.tag')} />}
                  <StatusTag tone={r.mode === 'auto' ? 'info' : 'neutral'} text={t(r.mode === 'auto' ? 'recurring.mode_tag.auto' : 'recurring.mode_tag.ask')} />
                </View>
                <T v="cardTitle">{r.name}</T>
                <MoneyText kind={moneyKind(r.kind)} v="sectionTitle" text={`${r.kind === 'income' ? '+' : '−'}${formatMoney(r.amountMinor, cur, cfg)}`} />
              </Card>
              <Card style={{ padding: 0 }}>
                {row(t('recurring.row.category'), cat?.name ?? '', true)}
                {row(t('recurring.row.account'), acc?.name ?? '')}
                {row(t('recurring.row.repeat'), freqText(r, { t, tf }))}
                {row(t('recurring.row.start'), formatDate(r.startDate))}
                {row(t('recurring.row.end'), r.endDate ? formatDate(r.endDate) : t('recurring.end_never'))}
                {next && row(t('recurring.detail.next'), formatDate(next))}
              </Card>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/recurring/history', params: { ruleId: r.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.surface, borderWidth: 1, borderColor: th.c.hairline }}
              >
                <T>{t('recurring.detail.history')}</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <T color="inkSecondary">{tf('recurring.detail.history_count', { n: hist.length })}</T>
                  <ChevronRight size={18} color={th.c.inkTertiary} />
                </View>
              </Pressable>
              <T v="caption" color="inkTertiary">{t('recurring.detail.note')}</T>
              {r.status !== 'ended' && <Button label={t('common.edit')} onPress={() => router.push({ pathname: '/recurring/edit', params: { id: r.id } })} />}
              {r.status === 'active' && <Button kind="secondary" label={t('recurring.pause')} onPress={() => setPauseOpen(true)} />}
              {r.status === 'paused' && (
                <>
                  <Button kind="secondary" label={t('recurring.resume')} onPress={() => act('resume')} />
                  <Button kind="secondary" label={t('recurring.pause.end')} onPress={() => act('end')} />
                </>
              )}
              <BottomSheet visible={pauseOpen} onClose={() => setPauseOpen(false)} title={t('recurring.pause.title')}>
                <T color="inkSecondary">{t('recurring.pause.body')}</T>
                <Button label={t('recurring.pause.keep')} onPress={() => act('pause')} />
                <Button kind="secondary" label={t('recurring.pause.end')} onPress={() => act('end')} />
                <Button kind="secondary" label={t('common.cancel')} onPress={() => setPauseOpen(false)} />
              </BottomSheet>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
