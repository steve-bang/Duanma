/**
 * Mục đích: xử lý lần định kỳ không ghi được — thiếu số dư (REC-10) hoặc tài khoản đã lưu trữ (REC-10b).
 * Quy tắc: REC-BR-008 (lỗi giữ ở chờ xử lý kèm lý do, không tự mất). Đổi tài khoản của quy tắc chỉ áp dụng các lần sau (REC-BR-005).
 * Phụ thuộc: logic/recurringHistory.failKind, balanceAfter, RecurringService, LedgerService, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { allBalances } from '@pfm/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AlertTriangle } from 'lucide-react-native';
import { moneyKind } from '@/logic/recurringVm';
import React, { useState } from 'react';
import { View } from 'react-native';
import { ErrorNote, useActionError } from '@/components/actionError';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney } from '@/logic/format';
import { failKind } from '@/logic/recurringHistory';
import { Button, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function RecurringFailed() {
  const { ruleId, due } = useLocalSearchParams<{ ruleId: string; due: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, recurring, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [retryErr, setRetryErr] = useState<MessageKey>();
  return (
    <Screen>
      <PageHeader title={t('recurring.failed.title')} onBack={() => router.back()} />
      <ErrorNote error={guard.error} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const o = d.occurrences.find((x) => x.ruleId === ruleId && x.dueDate === due);
          if (!o || o.status !== 'pending') return <T color="inkSecondary">{t('recurring.tab_empty')}</T>;
          const kind = failKind(o.failure);
          const acc = d.accounts.find((a) => a.id === o.snapshot.accountId);
          const cur = acc?.currency ?? cfg.baseCurrency;
          const m = (v: number) => formatMoney(v, cur, cfg);
          const balance = allBalances(d.accounts, d.txns).get(o.snapshot.accountId) ?? 0;
          const missing = Math.max(0, o.snapshot.amountMinor - balance);
          const tint = kind === 'archived' ? th.c.warningTint : th.c.errorTint;
          const fg = kind === 'archived' ? th.c.warning : th.c.error;
          const done = () => {
            bump();
            router.back();
          };
          const retry = () => {
            try {
              recurring?.confirm(o.ruleId, o.dueDate);
              done();
            } catch (e) {
              setRetryErr(domainErrorKey(e, hasKey));
            }
          };
          const row = (label: string, node: React.ReactNode, first = false) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: th.s.smd, borderTopWidth: first ? 0 : 1, borderTopColor: th.c.hairline }}>
              <T color="inkSecondary">{label}</T>
              {node}
            </View>
          );
          return (
            <>
              <View accessibilityRole="alert" style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: tint }}>
                <AlertTriangle size={20} color={fg} />
                <T style={{ flex: 1 }} color={kind === 'archived' ? 'warning' : 'error'}>
                  {t(kind === 'insufficient' ? 'recurring.failed.insufficient' : kind === 'archived' ? 'recurring.failed.archived' : 'recurring.failed.other')}
                </T>
              </View>
              <T v="cardTitle">{`${o.snapshot.name} · ${formatDate(o.dueDate)}`}</T>
              <Card style={{ padding: 0 }}>
                {row(t('recurring.row.account'), <T>{acc?.name ?? ''}</T>, true)}
                {row(t('recurring.failed.need'), <MoneyText kind={moneyKind(o.snapshot.kind)} text={m(o.snapshot.amountMinor)} />)}
                {kind === 'insufficient' && row(t('recurring.failed.balance'), <MoneyText kind="neutral" text={m(balance)} />)}
                {kind === 'insufficient' && row(t('recurring.failed.missing'), <MoneyText kind="expense" text={m(missing)} />)}
              </Card>
              {retryErr && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(retryErr)}</T>}
              {kind === 'insufficient' && (
                <Button label={t('recurring.failed.topup')} onPress={() => router.push({ pathname: '/(tabs)/add', params: { transferTo: o.snapshot.accountId } })} />
              )}
              {kind === 'archived' && (
                <Button
                  label={t('recurring.failed.restore')}
                  onPress={() => {
                    if (ledger && guard.run(() => ledger.setAccountArchived(o.snapshot.accountId, false))) bump();
                  }}
                />
              )}
              <Button kind={kind === 'other' ? 'primary' : 'secondary'} label={t('recurring.failed.retry')} onPress={retry} />
              <Button kind="secondary" label={t(kind === 'archived' ? 'recurring.failed.pick_other' : 'recurring.failed.change_account')} onPress={() => router.push({ pathname: '/recurring/edit', params: { id: o.ruleId } })} />
              {kind === 'archived' && (
                <Button
                  kind="secondary"
                  label={t('recurring.failed.pause_rule')}
                  onPress={() => {
                    if (guard.run(() => recurring?.setRuleStatus(o.ruleId, 'pause'))) done();
                  }}
                />
              )}
              <Button
                kind="secondary"
                label={t('recurring.failed.skip')}
                onPress={() => {
                  if (guard.run(() => recurring?.skip(o.ruleId, o.dueDate))) done();
                }}
              />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
