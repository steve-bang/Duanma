/**
 * Mục đích: danh sách mục tiêu — tiến độ (tối đa 100%, báo phần vượt), mốc, ước tính kèm giả định, đóng góp, trạng thái.
 * Quy tắc: GOAL-BR-006/010/014/016, GBR-012 (đóng góp không đổi số dư; ghi chú hiển thị ngay trên màn hình).
 * Phụ thuộc: logic/planVm, logic/planForm, PlanService, useData, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney } from '@/logic/format';
import { validateContribution } from '@/logic/planForm';
import { buildGoalRows } from '@/logic/planVm';
import { localToday } from '@/logic/format';
import { Button, Card, Field, ProgressBar, Screen, StateView, T } from '@/components/ui';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Goals() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, plan, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [text, setText] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, MessageKey | undefined>>({});
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  const shown =
    state.kind === 'ready' && state.data.goals.length === 0 ? ({ kind: 'empty' } as const) : state;
  const add = (goalId: string) => {
    const r = validateContribution(text[goalId] ?? '', cfg);
    setErr({ ...err, [goalId]: r.ok ? undefined : r.error });
    if (!r.ok) return;
    try {
      plan?.contribute(goalId, r.amountMinor);
      setText({ ...text, [goalId]: '' });
      bump();
      Alert.alert(t('goal.contributed'), t('goal.contribute.note'));
    } catch (e) {
      setErr({ ...err, [goalId]: domainErrorKey(e, hasKey) });
    }
  };
  const act = (id: string, a: 'pause' | 'resume' | 'archive' | 'restore') => {
    if (guard.run(() => plan?.setGoalStatus(id, a))) bump();
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('goal.title')}
      </T>
      <Button label={t('goal.new')} onPress={() => router.push('/goals/new')} />
      <ErrorNote error={guard.error} />
      <StateView
        state={shown}
        onRetry={reload}
        empty={{ title: t('goal.empty.title'), body: t('goal.empty.body') }}
      >
        {(d) => {
          const today = localToday(new Date());
          return (
            <>
              {buildGoalRows(d.goals, d.contributions, today, cfg).map((r) => {
                const g = r.goal;
                const p = r.projection;
                return (
                  <Card key={g.id} style={{ gap: th.s.ssm, opacity: g.status === 'archived' ? 0.6 : 1 }}>
                    <T v="cardTitle">{g.name}</T>
                    <T v="caption" color="inkTertiary">{t(`goal.status.${g.status}`)}</T>
                    <ProgressBar pct={r.pct} color={g.status === 'completed' ? 'income' : 'primary'} />
                    <T v="secondary" color="inkSecondary">
                      {`${t('goal.progress')}: ${m(g.currentMinor)} / ${m(g.targetMinor)} (${Math.round(r.pct)}%)`}
                    </T>
                    {r.overMinor > 0 && (
                      <T v="secondary" color="income">{`${t('goal.over')}: ${m(r.overMinor)}`}</T>
                    )}
                    <T v="caption" color="inkTertiary">
                      {`${t('goal.milestones')}: ${r.milestones.map((x) => `${x.pct}%${x.reached ? ' ✓' : ''}`).join(' · ')}`}
                    </T>
                    {g.targetDate && (
                      <T v="caption" color="inkTertiary">{`${t('goal.date')}: ${formatDate(g.targetDate)}`}</T>
                    )}
                    {p && (
                      <>
                        <T v="secondary" color="inkSecondary">
                          {p.date
                            ? `${t('goal.projection')}: ${formatDate(p.date)}${p.onTrack === null ? '' : ` · ${p.onTrack ? t('goal.on_track') : t('goal.off_track')}`}`
                            : t('goal.projection.none')}
                        </T>
                        <T v="caption" color="inkTertiary">
                          {`${t('goal.projection.basis')} ${p.assumption.months} ${t('goal.projection.months')}`}
                        </T>
                      </>
                    )}
                    {g.status === 'active' && (
                      <>
                        <Field
                          label={t('goal.contribute')}
                          value={text[g.id] ?? ''}
                          onChangeText={(v) => setText({ ...text, [g.id]: v })}
                          keyboardType="decimal-pad"
                          help={t('goal.contribute.note')}
                          error={err[g.id]}
                        />
                        <Button label={t('goal.contribute')} onPress={() => add(g.id)} />
                      </>
                    )}
                    {d.contributions.filter((c) => c.goalId === g.id).length > 0 && (
                      <T v="label" color="inkSecondary">{t('goal.contrib.history')}</T>
                    )}
                    {d.contributions
                      .filter((c) => c.goalId === g.id)
                      .slice(-3)
                      .reverse()
                      .map((c) => (
                        <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                          <T v="secondary">{`${formatDate(c.date)} · +${m(c.amountMinor)}`}</T>
                          {g.status !== 'archived' && (
                            <Button
                              kind="secondary"
                              label={t('goal.contrib.void')}
                              onPress={() =>
                                Alert.alert(t('goal.contrib.void_confirm'), undefined, [
                                  { text: t('common.cancel'), style: 'cancel' },
                                  {
                                    text: t('goal.contrib.void'),
                                    style: 'destructive',
                                    onPress: () => {
                                      if (!c.id) return;
                                      if (guard.run(() => plan?.voidContribution(c.id!))) bump();
                                    },
                                  },
                                ])
                              }
                            />
                          )}
                        </View>
                      ))}
                    {g.status !== 'archived' && (
                      <Button
                        kind="secondary"
                        label={t('goal.edit')}
                        onPress={() => router.push({ pathname: '/goals/new', params: { id: g.id } })}
                      />
                    )}
                    <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                      {g.status === 'active' && (
                        <View style={{ flex: 1 }}>
                          <Button kind="secondary" label={t('goal.pause')} onPress={() => act(g.id, 'pause')} />
                        </View>
                      )}
                      {g.status === 'paused' && (
                        <View style={{ flex: 1 }}>
                          <Button kind="secondary" label={t('goal.resume')} onPress={() => act(g.id, 'resume')} />
                        </View>
                      )}
                      {g.status !== 'archived' ? (
                        <View style={{ flex: 1 }}>
                          <Button kind="secondary" label={t('goal.archive')} onPress={() => act(g.id, 'archive')} />
                        </View>
                      ) : (
                        <View style={{ flex: 1 }}>
                          <Button kind="secondary" label={t('goal.restore')} onPress={() => act(g.id, 'restore')} />
                        </View>
                      )}
                    </View>
                  </Card>
                );
              })}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
