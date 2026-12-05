/**
 * Mục đích: chi tiết mục tiêu (GOAL-02a/b/c, GOAL-10, GOAL-12) — đã tích lũy, tiến độ, hạn, cần góp mỗi tháng, mốc, dự kiến đạt, lịch sử; thêm đóng góp, sửa, tạm dừng/tiếp tục, lưu trữ.
 * Quy tắc: GOAL-BR-006/008/010/016, GBR-012 (đóng góp không đổi số dư). Phụ thuộc: logic/planVm, goalVm, PlanService, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Check, Info } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { ErrorNote, useActionError } from '@/components/actionError';
import { BottomSheet } from '@/components/sheet';
import { StatusTag } from '@/components/statusTag';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { monthlyNeeded } from '@/logic/goalVm';
import { validateContribution } from '@/logic/planForm';
import { buildGoalRows } from '@/logic/planVm';
import { Button, Card, Field, MoneyText, PageHeader, ProgressBar, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function GoalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, plan, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState<MessageKey>();
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  const today = localToday(new Date());
  return (
    <Screen>
      <PageHeader title={t('goal.title')} onBack={() => router.back()} />
      <ErrorNote error={guard.error} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const row = buildGoalRows(d.goals, d.contributions, today, cfg).find((r) => r.goal.id === id);
          if (!row) return <T color="inkSecondary">{t('goal.tab_empty')}</T>;
          const { goal: g, pct, overMinor, milestones, projection: p } = row;
          const contribs = d.contributions.filter((c) => c.goalId === g.id);
          const need = monthlyNeeded(g, today);
          const tone = g.status === 'completed' || pct >= 100 ? 'success' : g.status === 'paused' ? 'warning' : 'info';
          const act = (a: 'pause' | 'resume' | 'archive' | 'restore') => {
            if (guard.run(() => plan?.setGoalStatus(g.id, a))) bump();
          };
          const add = () => {
            const r = validateContribution(text, cfg);
            if (!r.ok) return setErr(r.error);
            try {
              plan?.contribute(g.id, r.amountMinor);
              setText('');
              setErr(undefined);
              setOpen(false);
              bump();
            } catch (e) {
              setErr(domainErrorKey(e, hasKey));
            }
          };
          const row2 = (label: string, value: string, first = false) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: th.s.smd, borderTopWidth: first ? 0 : 1, borderTopColor: th.c.hairline }}>
              <T color="inkSecondary">{label}</T>
              <T style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
            </View>
          );
          return (
            <>
              <T v="sectionTitle" accessibilityRole="header">{g.name}</T>
              <Card style={{ gap: th.s.ssm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <T v="caption" color="inkSecondary">{t('goal.detail.saved')}</T>
                  <StatusTag tone={tone} text={pct >= 100 && g.status === 'active' ? t('goal.row.reached') : t(`goal.status.${g.status}`)} />
                </View>
                <MoneyText v="amountLg" kind="neutral" text={m(g.currentMinor)} />
                <T v="caption" color="inkSecondary">{tf('goal.detail.target_line', { amount: m(g.targetMinor) })}</T>
                <ProgressBar pct={pct} color={pct >= 100 ? 'income' : g.status === 'paused' ? 'inkTertiary' : 'primary'} />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <T style={{ fontWeight: '600' }}>{`${Math.round(pct)}%`}</T>
                  {overMinor === 0 && <T color="inkSecondary">{tf('goal.detail.left', { amount: m(Math.max(0, g.targetMinor - g.currentMinor)) })}</T>}
                </View>
                {overMinor > 0 && <T v="secondary" color="income">{tf('goal.detail.over_line', { amount: m(overMinor) })}</T>}
              </Card>
              <View style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.primaryTint }}>
                <Info size={18} color={th.c.primary} />
                <T v="secondary" style={{ flex: 1 }}>{t('goal.contribute.note')}</T>
              </View>
              <Card style={{ padding: 0 }}>
                {row2(t('goal.detail.due'), g.targetDate ? formatDate(g.targetDate) : '—', true)}
                {need !== null && row2(t('goal.detail.monthly'), `≈ ${m(need)}`)}
                {p && row2(t('goal.detail.projection'), p.date ? `${formatDate(p.date)}${p.onTrack === null ? '' : ` · ${p.onTrack ? t('goal.on_track') : t('goal.off_track')}`}` : t('goal.detail.no_data'))}
              </Card>
              {p && <T v="caption" color="inkTertiary">{tf('goal.detail.assumption', { n: p.assumption.months })}</T>}
              <T v="label">{t('goal.detail.milestones')}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}>
                {milestones.map((x) => (
                  <View key={x.pct} accessible accessibilityLabel={`${x.pct}%${x.reached ? ` ${t('goal.detail.milestone_reached')}` : ''}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: th.s.smd, borderRadius: th.r.pill, borderWidth: 1, borderColor: x.reached ? th.c.income : th.c.borderControl, backgroundColor: x.reached ? th.c.incomeTint : th.c.surface }}>
                    {x.reached && <Check size={14} color={th.c.income} />}
                    <T color={x.reached ? 'income' : 'inkSecondary'}>{`${x.pct}%`}</T>
                  </View>
                ))}
              </View>
              <T v="label">{t('goal.detail.history')}</T>
              {contribs.length === 0 ? (
                <T color="inkSecondary">{t('goal.detail.no_data')}</T>
              ) : (
                <Card style={{ padding: 0 }}>
                  {[...contribs].reverse().map((c, k) => (
                    <View key={c.id ?? k} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                      <View>
                        <T>{formatDate(c.date)}</T>
                        <MoneyText kind="income" text={`+${m(c.amountMinor)}`} />
                      </View>
                      {g.status !== 'archived' && c.id && (
                        <Button
                          kind="secondary"
                          label={t('goal.contrib.void')}
                          onPress={() =>
                            Alert.alert(t('goal.contrib.void_confirm'), undefined, [
                              { text: t('common.cancel'), style: 'cancel' },
                              { text: t('goal.contrib.void'), style: 'destructive', onPress: () => { if (guard.run(() => plan?.voidContribution(c.id!))) bump(); } },
                            ])
                          }
                        />
                      )}
                    </View>
                  ))}
                </Card>
              )}
              {g.status === 'active' && <Button label={t('goal.detail.add')} onPress={() => setOpen(true)} />}
              {g.status === 'paused' && (
                <>
                  <T v="caption" color="inkTertiary">{t('goal.detail.paused_note')}</T>
                  <Button label={t('goal.resume')} onPress={() => act('resume')} />
                </>
              )}
              {g.status === 'archived' && <Button label={t('goal.restore')} onPress={() => act('restore')} />}
              {g.status !== 'archived' && (
                <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                  <View style={{ flex: 1 }}>
                    <Button kind="secondary" label={t('common.edit')} onPress={() => router.push({ pathname: '/goals/new', params: { id: g.id } })} />
                  </View>
                  {g.status === 'active' && (
                    <View style={{ flex: 1 }}>
                      <Button kind="secondary" label={t('goal.pause')} onPress={() => act('pause')} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Button kind="secondary" label={t('goal.archive')} onPress={() => act('archive')} />
                  </View>
                </View>
              )}
              <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('goal.detail.sheet_title')}>
                <Field label={t('goal.contribute')} value={text} onChangeText={(v) => { setText(v); setErr(undefined); }} keyboardType="decimal-pad" help={t('goal.contribute.note')} error={err} />
                <Button label={t('goal.contribute')} onPress={add} />
              </BottomSheet>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
