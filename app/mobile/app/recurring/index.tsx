/**
 * Mục đích: Giao dịch định kỳ — lần chờ xác nhận (xác nhận/đổi số tiền riêng lần đó/bỏ qua), danh sách quy tắc, tạm dừng/tiếp tục/kết thúc.
 * Quy tắc: REC-BR-003/005/008/010 (hỏi trước khi ghi, snapshot, lỗi giữ chờ xử lý kèm lý do), REC-BR-009 (giới hạn gói), D-06.
 * Phụ thuộc: logic/recurringVm, RecurringService, useData, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney, localToday, parseAmountText } from '@/logic/format';
import { amountError } from '@/logic/txnForm';
import { codeLabel } from '@/logic/labels';
import { buildPending, buildRuleRows } from '@/logic/recurringVm';
import { Button, Card, Field, Screen, StateView, T } from '@/components/ui';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Recurring() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, recurring, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [amount, setAmount] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, MessageKey | undefined>>({});
  const shown = state.kind === 'ready' && state.data.rules.length === 0 ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{t('recurring.title')}</T>
      <Button label={t('recurring.new')} onPress={() => router.push('/recurring/edit')} />
      <ErrorNote error={guard.error} />
      <StateView state={shown} onRetry={reload} empty={{ title: t('recurring.empty.title'), body: t('recurring.empty.body') }}>
        {(d) => {
          const today = localToday(new Date());
          const pending = buildPending(d.rules, d.occurrences);
          const money = (v: number, accId: string) => formatMoney(v, d.accounts.find((a) => a.id === accId)?.currency ?? cfg.baseCurrency, cfg);
          const confirm = (ruleId: string, due: string, accId: string) => {
            const key = `${ruleId}|${due}`;
            let override: number | undefined;
            if ((amount[key] ?? '').trim()) {
              const exp = cfg.currencies.find((c) => c.code === d.accounts.find((a) => a.id === accId)?.currency)?.exponent ?? 0;
              const p = parseAmountText(amount[key] ?? '', exp, cfg.txn.amountSuffixes);
              const bad = amountError(p, cfg.maxAmountMinor);
              if (bad || !p.ok) return setErr({ ...err, [key]: bad ?? 'error.amount_format' });
              override = p.minor;
            }
            try {
              recurring?.confirm(ruleId, due, override);
              setErr({ ...err, [key]: undefined });
              bump();
              Alert.alert(t('recurring.recorded'));
            } catch (e) {
              setErr({ ...err, [key]: domainErrorKey(e, hasKey) });
            }
          };
          const act = (id: string, a: 'pause' | 'resume' | 'end') => {
            const run = () => {
              if (guard.run(() => recurring?.setRuleStatus(id, a))) bump();
            };
            if (a !== 'end') return run();
            Alert.alert(t('recurring.end.confirm'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('recurring.end'), style: 'destructive', onPress: run },
            ]);
          };
          return (
            <>
              {pending.length > 0 && <T v="sectionTitle">{t('recurring.pending')}</T>}
              {[...new Set(pending.map((p) => p.occurrence.ruleId))].map((ruleId) => {
                const rows = pending.filter((p) => p.occurrence.ruleId === ruleId);
                if (rows.length < 2) return null;
                return (
                  <Button
                    key={`skipall-${ruleId}`}
                    kind="secondary"
                    label={tf('recurring.skip_all', { n: rows.length, name: rows[0]?.ruleName ?? '' })}
                    onPress={() =>
                      Alert.alert(tf('recurring.skip_all', { n: rows.length, name: rows[0]?.ruleName ?? '' }), undefined, [
                        { text: t('common.cancel'), style: 'cancel' },
                        {
                          text: t('recurring.skip'),
                          style: 'destructive',
                          onPress: () => {
                            if (guard.run(() => recurring?.skipAllPending(ruleId))) bump();
                          },
                        },
                      ])
                    }
                  />
                );
              })}
              {pending.map(({ occurrence: o, ruleName, failure }) => {
                const key = `${o.ruleId}|${o.dueDate}`;
                return (
                  <Card key={key} style={{ gap: th.s.ssm }}>
                    <T v="cardTitle">{ruleName}</T>
                    <T v="secondary" color="inkSecondary">{`${formatDate(o.dueDate)} · ${money(o.snapshot.amountMinor, o.snapshot.accountId)}`}</T>
                    {failure && (
                      <T v="secondary" color="warning">{`${t('recurring.failed')}: ${hasKey(`error.${failure}`) ? t(`error.${failure}` as MessageKey) : failure}`}</T>
                    )}
                    <Field label={`${t('recurring.confirm.amount')} (${t('common.optional')})`} value={amount[key] ?? ''} onChangeText={(v) => setAmount({ ...amount, [key]: v })} keyboardType="decimal-pad" error={err[key]} />
                    <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                      <View style={{ flex: 1 }}>
                        <Button label={t('recurring.confirm')} onPress={() => confirm(o.ruleId, o.dueDate, o.snapshot.accountId)} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button kind="secondary" label={t('recurring.skip')} onPress={() => { recurring?.skip(o.ruleId, o.dueDate); bump(); }} />
                      </View>
                    </View>
                  </Card>
                );
              })}
              <T v="sectionTitle">{t('recurring.title')}</T>
              {buildRuleRows(d.rules, today).map(({ rule: r, nextDue }) => (
                <Card key={r.id} style={{ gap: th.s.ssm, opacity: r.status === 'ended' ? 0.6 : 1 }}>
                  <T v="cardTitle">{r.name}</T>
                  <T v="secondary" color="inkSecondary">{`${money(r.amountMinor, r.accountId)} · ${t('recurring.every')} ${r.interval} ${codeLabel('frequency', r.frequency)} · ${t(`recurring.status.${r.status}`)}`}</T>
                  {nextDue && <T v="caption" color="inkTertiary">{`${t('recurring.next')}: ${formatDate(nextDue)}`}</T>}
                  {r.status !== 'ended' && (
                    <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                      <View style={{ flex: 1 }}>
                        <Button kind="secondary" label={t('common.edit')} onPress={() => router.push({ pathname: '/recurring/edit', params: { id: r.id } })} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button kind="secondary" label={r.status === 'active' ? t('recurring.pause') : t('recurring.resume')} onPress={() => act(r.id, r.status === 'active' ? 'pause' : 'resume')} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Button kind="danger" label={t('recurring.end')} onPress={() => act(r.id, 'end')} />
                      </View>
                    </View>
                  )}
                </Card>
              ))}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
