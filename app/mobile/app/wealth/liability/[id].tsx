/**
 * Mục đích: chi tiết khoản nợ — dư nợ, tiến độ trả gốc, ghi nhận trả nợ (gốc không là chi phí, lãi là chi phí),
 * cập nhật dư nợ có lý do, lịch trả ước tính, lịch sử, lưu trữ/khôi phục.
 * Quy tắc: LIA-BR-009..012/015/016, NW-BR-012 (lưu trữ vẫn tính Net Worth).
 * Phụ thuộc: logic/wealthForm, logic/wealthVm, LedgerService.repayDebt, WealthService, useData, ui.
 */
import { allBalances } from '@pfm/domain';
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney, parseAmountInput } from '@/logic/format';
import { codeLabel } from '@/logic/labels';
import { validateAdjustForm, validateRepayForm } from '@/logic/wealthForm';
import { buildSchedule, changeHistory } from '@/logic/wealthVm';
import { Badge, InfoCard } from '@/components/wealthRows';
import { Button, Card, Choice, Field, MoneyText, PageHeader, ProgressBar, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function LiabilityDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, wealth, ledger, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [panel, setPanel] = useState<'repay' | 'adjust' | null>(null);
  const [accountId, setAccountId] = useState<string>();
  const [principal, setPrincipal] = useState('');
  const [interest, setInterest] = useState('');
  const [interestCat, setInterestCat] = useState<string>();
  const [adjAmount, setAdjAmount] = useState('');
  const [adjReason, setAdjReason] = useState('');
  const [months, setMonths] = useState(String(cfg.defaultScheduleMonths));
  const [errors, setErrors] = useState<Partial<Record<'principal' | 'interest' | 'amount' | 'reason', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const shown = state.kind === 'ready' && !state.data.liabilities.some((l) => l.id === id) ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <StateView state={shown} onRetry={reload} empty={{ title: t('liability.empty'), body: '' }}>
        {(d) => {
          const l = d.liabilities.find((x) => x.id === id)!;
          const m = (v: number) => formatMoney(v, l.currency, cfg, hide);
          const first = d.liabilityChanges.find((c) => c.liabilityId === l.id && c.kind === 'initial');
          const initial = Math.max(first?.outstandingMinor ?? l.outstandingMinor, l.outstandingMinor);
          const paidPct = initial > 0 ? Math.max(0, ((initial - l.outstandingMinor) / initial) * 100) : 0;
          const accounts = d.accounts.filter((a) => !a.archived && a.currency === l.currency);
          const bal = allBalances(d.accounts, d.txns);
          const cats = d.categories.filter((c) => !c.archived && c.type === 'expense');
          const history = changeHistory(d.liabilityChanges.filter((c) => c.liabilityId === l.id));
          const rows = buildSchedule(l, Number(months));
          const exp = cfg.currencies.find((c) => c.code === l.currency)?.exponent ?? 0;
          const principalPreview = parseAmountInput(principal, exp) ?? 0;
          const interestPreview = interest.trim() ? (parseAmountInput(interest, exp) ?? 0) : 0;

          const repay = () => {
            const r = validateRepayForm({ principalText: principal, interestText: interest, currency: l.currency }, l.outstandingMinor, cfg);
            const errs: typeof errors = r.ok ? {} : { ...r.errors };
            if (!accountId) { setFail('error.account_missing'); return; }
            if (r.ok && r.interestMinor > 0 && !interestCat) { setErrors({ interest: 'error.category_missing' }); return; }
            setErrors(errs);
            if (!r.ok) return;
            try {
              ledger?.repayDebt(l.id, accountId, r.principalMinor, r.interestMinor > 0 && interestCat ? { amountMinor: r.interestMinor, categoryId: interestCat } : undefined);
              setPrincipal('');
              setInterest('');
              setFail(undefined);
              bump();
              const after = l.outstandingMinor - r.principalMinor;
              Alert.alert(after === 0 ? t('liability.settle.done') : t('liability.repay.done'));
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const adjust = () => {
            const r = validateAdjustForm(adjAmount, adjReason, l.currency, cfg);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              wealth?.adjustOutstanding(l.id, r.newMinor, r.reason);
              setAdjAmount('');
              setAdjReason('');
              setFail(undefined);
              bump();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const archive = () => {
            const run = () => {
              try {
                wealth?.setLiabilityArchived(l.id, !l.archived);
                setFail(undefined);
                bump();
              } catch (e) {
                setFail(domainErrorKey(e, hasKey));
              }
            };
            if (l.archived || l.status === 'settled') return run();
            Alert.alert(t('liability.archive.confirm'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('liability.archive'), onPress: run },
            ]);
          };
          return (
            <>
              <PageHeader title={l.name} onBack={() => router.back()} />
              <Card style={{ gap: th.s.ssm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: th.s.ssm }}>
                  <T v="secondary" color="inkSecondary">{t('liability.outstanding')}</T>
                  <Badge text={`${codeLabel('liability.type', l.type)}${l.status === 'settled' ? ` · ${t('liability.settled')}` : l.archived ? ` · ${t('liability.archived_section')}` : ''}`} />
                </View>
                <MoneyText v="amountLg" kind="expense" text={m(l.outstandingMinor)} />
                <ProgressBar pct={paidPct} color="primary" />
                <T v="caption" color="inkTertiary">{tf('liability.paid_of_initial', { pct: Math.round(paidPct), initial: m(initial) })}</T>
              </Card>
              <InfoCard
                rows={[
                  { label: t('liability.paid_principal'), value: m(Math.max(0, initial - l.outstandingMinor)) },
                  { label: t('liability.rate'), value: l.annualRatePct === undefined ? undefined : `${String(l.annualRatePct).replace('.', ',')}%` },
                  { label: t('liability.due'), value: l.dueDate ? formatDate(l.dueDate) : undefined },
                ]}
              />
              {fail && !panel && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              {l.status === 'active' && <Button label={t('liability.repay')} onPress={() => setPanel(panel === 'repay' ? null : 'repay')} />}
              <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                <View style={{ flex: 1 }}>
                  <Button kind="secondary" label={t('liability.adjust')} onPress={() => setPanel(panel === 'adjust' ? null : 'adjust')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Button kind="secondary" label={t('common.edit')} onPress={() => router.push({ pathname: '/wealth/liability-edit', params: { id: l.id } })} />
                </View>
              </View>

              {l.status === 'active' && panel === 'repay' && (
                <>
                  <T v="sectionTitle">{t('liability.repay')}</T>
                  <T v="label">{t('liability.repay.account')}</T>
                  <Choice value={accountId} onChange={setAccountId} options={accounts.map((a) => ({ value: a.id, label: `${a.name} · ${formatMoney(bal.get(a.id) ?? 0, a.currency, cfg, hide)}` }))} label={t('liability.repay.account')} />
                  <Field label={t('liability.repay.principal')} value={principal} onChangeText={setPrincipal} keyboardType="decimal-pad" error={errors.principal} />
                  <Field label={`${t('liability.repay.interest')} (${t('common.optional')})`} value={interest} onChangeText={setInterest} keyboardType="decimal-pad" error={errors.interest} />
                  {interestPreview > 0 &&
                    (cats.length === 0 ? (
                      <T v="secondary" color="warning">{t('liability.repay.no_interest_category')}</T>
                    ) : (
                      <>
                        <T v="label">{t('liability.repay.interest_category')}</T>
                        <Choice value={interestCat} onChange={setInterestCat} options={cats.map((c) => ({ value: c.id, label: c.name }))} />
                      </>
                    ))}
                  {principalPreview > 0 && (
                    <Card style={{ gap: th.s.sxs }}>
                      <Row label={t('liability.repay.total')} text={m(principalPreview + interestPreview)} />
                      <Row label={t('liability.repay.after')} text={m(Math.max(0, l.outstandingMinor - principalPreview))} />
                      {interestPreview > 0 && <Row label={t('liability.repay.expense')} text={m(interestPreview)} />}
                    </Card>
                  )}
                  {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
                  <Button label={t('liability.repay')} onPress={repay} />
                </>
              )}

              {panel === 'adjust' && (
                <>
              <T v="sectionTitle">{t('liability.adjust')}</T>
              <Field label={t('liability.adjust.new')} value={adjAmount} onChangeText={setAdjAmount} keyboardType="decimal-pad" error={errors.amount} />
              <Field label={t('liability.adjust.reason')} value={adjReason} onChangeText={setAdjReason} error={errors.reason} />
              <T v="caption" color="inkTertiary">{t('liability.adjust.note')}</T>
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              <Button label={t('liability.adjust')} onPress={adjust} />
                </>
              )}

              {l.status === 'active' && (
                <>
                  <T v="sectionTitle">{t('liability.schedule')}</T>
                  <Field label={t('liability.schedule.months')} value={months} onChangeText={setMonths} keyboardType="number-pad" />
                  {rows === null ? (
                    <T v="secondary" color="inkSecondary">{l.annualRatePct === undefined ? t('liability.schedule.no_rate') : t('error.amount_zero')}</T>
                  ) : (
                    <>
                      <T v="caption" color="inkTertiary">{t('liability.schedule.note')}</T>
                      {rows.map((r) => (
                        <T key={r.n} v="secondary" color="inkSecondary">{`${t('liability.schedule.period')} ${r.n}: ${t('liability.schedule.principal')} ${m(r.principalMinor)} · ${t('liability.schedule.interest')} ${m(r.interestMinor)} · ${t('liability.schedule.remaining')} ${m(r.balanceAfterMinor)}`}</T>
                      ))}
                    </>
                  )}
                </>
              )}

              <T v="sectionTitle">{`${t('liability.history')} · ${tf('liability.history_count', { n: history.length })}`}</T>
              {history.map((h, i) => (
                <Card key={i} style={{ gap: 6 }}>
                  <T>{m(h.outstandingMinor)}</T>
                  <T v="caption" color="inkTertiary">{`${formatDate(h.asOf)} · ${t(`history.${h.kind}`)}${h.reason ? ` · ${codeLabel('history.reason', h.reason)}` : ''}`}</T>
                  {i === 0 && h.kind === 'update' && history.length > 1 && h.id && (
                    <Button
                      kind="secondary"
                      label={t('history.undo_adjust')}
                      onPress={() =>
                        Alert.alert(t('history.undo_adjust_confirm'), undefined, [
                          { text: t('common.cancel'), style: 'cancel' },
                          {
                            text: t('history.undo_adjust'),
                            style: 'destructive',
                            onPress: () => {
                              try {
                                wealth?.undoLiabilityAdjustment(h.id!);
                                setFail(undefined);
                                bump();
                              } catch (e) {
                                setFail(domainErrorKey(e, hasKey));
                              }
                            },
                          },
                        ])
                      }
                    />
                  )}
                </Card>
              ))}
              <Button kind="secondary" label={l.archived ? t('liability.restore') : t('liability.archive')} onPress={archive} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}

function Row({ label, text }: { label: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T color="inkSecondary">{label}</T>
      <T>{text}</T>
    </View>
  );
}
