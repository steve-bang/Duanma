/**
 * Mục đích: Giao dịch định kỳ (REC-01/09) — lần chờ xác nhận, tab Đang chạy/Tạm dừng/Đã kết thúc, thẻ dự kiến tháng, danh sách quy tắc.
 * Bấm quy tắc → chi tiết (REC-05); Xác nhận → bảng đáy (REC-04); lần không ghi được → màn lỗi (REC-10).
 * Quy tắc: REC-BR-003/005/008/010 (hỏi trước khi ghi, snapshot, lỗi giữ chờ xử lý kèm lý do), REC-BR-009 (giới hạn gói), D-06.
 * Phụ thuộc: logic/recurringVm, RecurringService, useData, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { allBalances, type Occurrence } from '@pfm/domain';
import { useRouter } from 'expo-router';
import { Plus, Repeat } from 'lucide-react-native';
import { Repeat as RepeatIcon } from 'lucide-react-native';
import { moneyKind } from '@/logic/recurringVm';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { RecurringConfirmSheet } from '@/components/recurringConfirmSheet';
import { StatusTag } from '@/components/statusTag';
import { categoryLook } from '@/logic/categoryStyle';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { freqText } from '@/logic/recurringLabel';
import { buildPending, buildRuleRows, monthTotals } from '@/logic/recurringVm';
import { Button, Card, IconButton, MoneyText, PageHeader, Screen, StateView, T, UnderlineTabs } from '@/components/ui';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Recurring() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, recurring, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [tab, setTab] = useState<'active' | 'paused' | 'ended'>('active');
  const [confirming, setConfirming] = useState<Occurrence | null>(null);
  const empty = state.kind === 'ready' && state.data.rules.length === 0;
  return (
    <Screen>
      <PageHeader
        title={t('recurring.title')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('recurring.new')} onPress={() => router.push('/recurring/edit')}>
            <Plus size={24} color={th.c.ink} />
          </IconButton>
        }
      />
      {!empty && (
        <UnderlineTabs
          value={tab}
          onChange={setTab}
          options={(['active', 'paused', 'ended'] as const).map((v) => ({ value: v, label: t(`recurring.status.${v}`) }))}
        />
      )}
      <ErrorNote error={guard.error} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const today = localToday(new Date());
          const money = (v: number, accId: string) => formatMoney(v, d.accounts.find((a) => a.id === accId)?.currency ?? cfg.baseCurrency, cfg);
          if (d.rules.length === 0)
            return (
              <>
                <Card style={{ alignItems: 'center', gap: th.s.ssm }}>
                  <View style={{ width: 44, height: 44, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                    <RepeatIcon size={22} color={th.c.primary} />
                  </View>
                  <T v="cardTitle" style={{ textAlign: 'center' }}>{t('recurring.empty.title')}</T>
                  <T color="inkSecondary" style={{ textAlign: 'center' }}>{t('recurring.empty.body')}</T>
                  <View style={{ alignSelf: 'stretch' }}>
                    <Button label={t('recurring.empty.cta')} onPress={() => router.push('/recurring/edit')} />
                  </View>
                </Card>
                <T v="caption" color="inkTertiary">{t('recurring.suggest.title')}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}>
                  {cfg.recurring.suggestions.map((s) => (
                    <Pressable
                      key={s.id}
                      accessibilityRole="button"
                      onPress={() => router.push({ pathname: '/recurring/edit', params: { name: t(`recurring.suggest.${s.id}` as MessageKey), kind: s.kind } })}
                      style={{ minHeight: 40, paddingHorizontal: th.s.smd, justifyContent: 'center', borderRadius: th.r.pill, borderWidth: 1, borderColor: th.c.borderControl, backgroundColor: th.c.surface }}
                    >
                      <T>{t(`recurring.suggest.${s.id}` as MessageKey)}</T>
                    </Pressable>
                  ))}
                </View>
              </>
            );
          const pending = buildPending(d.rules, d.occurrences);
          const skipAll = (ruleId: string, n: number, name: string) =>
            Alert.alert(tf('recurring.skip_all', { n, name }), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('recurring.skip'), style: 'destructive', onPress: () => { if (guard.run(() => recurring?.skipAllPending(ruleId))) bump(); } },
            ]);
          const bal = allBalances(d.accounts, d.txns);
          const confirmRule = confirming ? d.rules.find((r) => r.id === confirming.ruleId) : undefined;
          return (
            <>
              {pending.length > 0 && <T v="sectionTitle">{t('recurring.pending')}</T>}
              {[...new Set(pending.map((p) => p.occurrence.ruleId))].map((ruleId) => {
                const rows = pending.filter((p) => p.occurrence.ruleId === ruleId);
                if (rows.length < 2) return null;
                return <Button key={`skipall-${ruleId}`} kind="secondary" label={tf('recurring.skip_all', { n: rows.length, name: rows[0]?.ruleName ?? '' })} onPress={() => skipAll(ruleId, rows.length, rows[0]?.ruleName ?? '')} />;
              })}
              {pending.map(({ occurrence: o, ruleName, failure }) => (
                <Card key={`${o.ruleId}|${o.dueDate}`} style={{ gap: th.s.ssm }}>
                  <StatusTag tone={failure ? 'error' : 'warning'} text={failure ? t('recurring.failed') : t('recurring.pending')} />
                  <T v="cardTitle">{ruleName}</T>
                  <T v="secondary" color="inkSecondary">{`${formatDate(o.dueDate)} · ${money(o.snapshot.amountMinor, o.snapshot.accountId)}`}</T>
                  {failure && <T v="secondary" color="warning">{hasKey(`error.${failure}`) ? t(`error.${failure}` as MessageKey) : failure}</T>}
                  <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                    <View style={{ flex: 1 }}>
                      {failure && failure !== 'catch_up_limit' ? (
                        <Button label={t('recurring.fail.handle')} onPress={() => router.push({ pathname: '/recurring/failed', params: { ruleId: o.ruleId, due: o.dueDate } })} />
                      ) : (
                        <Button label={t('recurring.confirm')} onPress={() => setConfirming(o)} />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button kind="secondary" label={t('recurring.skip')} onPress={() => { recurring?.skip(o.ruleId, o.dueDate); bump(); }} />
                    </View>
                  </View>
                </Card>
              ))}
              {tab === 'active' && <MonthCard rules={d.rules} accounts={d.accounts} ym={today.slice(0, 7)} />}
              {(() => {
                const rows = buildRuleRows(d.rules, today).filter((x) => x.rule.status === tab);
                if (rows.length === 0) return <T color="inkSecondary">{t('recurring.tab_empty')}</T>;
                return (
                  <Card style={{ padding: 0 }}>
                    {rows.map(({ rule: r, nextDue }, k) => {
                      const cat = d.categories.find((c) => c.id === r.categoryId);
                      const look = cat ? categoryLook(cat, cfg) : { icon: cfg.categoryStyle.fallbackIcon, color: th.c.inkSecondary };
                      const accName = d.accounts.find((a) => a.id === r.accountId)?.name ?? '';
                      return (
                        <Pressable
                          key={r.id}
                          accessibilityRole="button"
                          accessibilityLabel={`${r.name}, ${money(r.amountMinor, r.accountId)}`}
                          onPress={() => router.push({ pathname: '/recurring/[id]', params: { id: r.id } })}
                          style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, padding: th.s.smd, minHeight: 72, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline, opacity: r.status === 'ended' ? 0.7 : 1 }}
                        >
                          <CategoryTile icon={look.icon} color={look.color} />
                          <View style={{ flex: 1, gap: 2 }}>
                            <T style={{ fontWeight: '600' }}>{r.name}</T>
                            <T v="caption" color="inkSecondary">{`${freqText(r, { t, tf })} · ${accName}`}</T>
                            <View style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'center' }}>
                              {r.kind === 'debt' && <StatusTag tone="warning" text={t('recurring.debt.tag')} />}
                              <StatusTag tone={r.mode === 'auto' ? 'info' : 'neutral'} text={t(r.mode === 'auto' ? 'recurring.mode_tag.auto' : 'recurring.mode_tag.ask')} />
                              {r.status !== 'active' && <StatusTag tone={r.status === 'paused' ? 'warning' : 'neutral'} text={t(`recurring.status.${r.status}`)} />}
                            </View>
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 2 }}>
                            <MoneyText kind={moneyKind(r.kind)} text={`${r.kind === 'income' ? '+' : '−'}${money(r.amountMinor, r.accountId)}`} />
                            {nextDue && (
                              <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                                <Repeat size={12} color={th.c.inkTertiary} />
                                <T v="caption" color="inkTertiary">{tf('recurring.next_on', { date: formatDate(nextDue).slice(0, 5) })}</T>
                              </View>
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </Card>
                );
              })()}
              <Button kind="secondary" label={t('recurring.calendar')} onPress={() => router.push('/recurring/calendar')} />
              <T v="caption" color="inkTertiary">{t('recurring.footer_note')}</T>
              <RecurringConfirmSheet
                occurrence={confirming}
                rule={confirmRule}
                account={confirming ? d.accounts.find((a) => a.id === confirming.snapshot.accountId) : undefined}
                balanceMinor={confirming ? (bal.get(confirming.snapshot.accountId) ?? 0) : 0}
                onClose={() => setConfirming(null)}
                onDone={() => {
                  setConfirming(null);
                  bump();
                }}
              />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}

function MonthCard({ rules, accounts, ym }: { rules: Parameters<typeof monthTotals>[0]; accounts: Parameters<typeof monthTotals>[1]; ym: string }) {
  const th = useTheme();
  const { cfg } = useRuntime();
  const tot = monthTotals(rules, accounts, ym, cfg.baseCurrency);
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  return (
    <Card style={{ gap: th.s.ssm }}>
      <T v="secondary" color="inkSecondary">{tf('recurring.month_forecast', { m: `${ym.slice(5)}/${ym.slice(0, 4)}` })}</T>
      <View style={{ flexDirection: 'row', gap: th.s.s20 }}>
        <View style={{ gap: 2 }}>
          <T v="caption" color="inkSecondary">{t('recurring.month_income')}</T>
          <MoneyText kind="income" v="sectionTitle" text={`+${m(tot.incomeMinor)}`} />
        </View>
        <View style={{ gap: 2 }}>
          <T v="caption" color="inkSecondary">{t('recurring.month_expense')}</T>
          <MoneyText kind="expense" v="sectionTitle" text={`−${m(tot.expenseMinor)}`} />
        </View>
      </View>
    </Card>
  );
}
