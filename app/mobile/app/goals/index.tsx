/**
 * Mục đích: danh sách mục tiêu (GOAL-01) — chip trạng thái, mỗi dòng có biểu tượng, đã góp/mục tiêu, %, thanh tiến độ; chạm để xem chi tiết.
 * Quy tắc: GOAL-BR-006/010 (tiến độ tối đa 100%, phần vượt báo ở chi tiết), GBR-012 (đóng góp không đổi số dư; ghi chú hiển thị ngay).
 * Phụ thuộc: logic/planVm, logic/goalVm, useData, ui.
 */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Plus, Target } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { formatMoney, localToday } from '@/logic/format';
import { GOAL_TABS, type GoalTab } from '@/logic/goalVm';
import { buildGoalRows } from '@/logic/planVm';
import { Button, Card, Choice, IconButton, PageHeader, ProgressBar, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Goals() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const [tab, setTab] = useState<GoalTab>('active');
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  const shown = state.kind === 'ready' && state.data.goals.length === 0 ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <PageHeader
        title={t('goal.title')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('goal.new')} onPress={() => router.push('/goals/new')}>
            <Plus size={24} color={th.c.ink} />
          </IconButton>
        }
      />
      <StateView state={shown} onRetry={reload} empty={{ title: t('goal.empty.title'), body: t('goal.empty.body'), action: { label: t('goal.new'), onPress: () => router.push('/goals/new') } }}>
        {(d) => {
          const rows = buildGoalRows(d.goals, d.contributions, localToday(new Date()), cfg).filter((r) => r.goal.status === tab);
          return (
            <>
              <Choice label={t('goal.title')} value={tab} onChange={setTab} options={GOAL_TABS.map((v) => ({ value: v, label: t(`goal.tab.${v}`) }))} />
              {rows.length === 0 ? (
                <T color="inkSecondary">{t('goal.tab_empty')}</T>
              ) : (
                <Card style={{ padding: 0, overflow: 'hidden' }}>
                  {rows.map(({ goal: g, pct }, k) => (
                    <Pressable
                      key={g.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${g.name}, ${m(g.currentMinor)} / ${m(g.targetMinor)}, ${Math.round(pct)}%`}
                      onPress={() => router.push({ pathname: '/goals/[id]', params: { id: g.id } })}
                      style={{ padding: th.s.smd, gap: th.s.ssm, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline, opacity: g.status === 'archived' ? 0.7 : 1 }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12 }}>
                        <View style={{ width: 40, height: 40, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                          <Target size={20} color={th.c.primary} />
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <T style={{ fontWeight: '600' }}>{g.name}</T>
                          <T v="caption" color="inkSecondary">{`${m(g.currentMinor)} / ${m(g.targetMinor)}`}</T>
                        </View>
                        {pct >= 100 ? <StatusTag tone="success" text={t('goal.row.reached')} /> : <T color="inkSecondary">{`${Math.round(pct)}%`}</T>}
                      </View>
                      <ProgressBar pct={pct} color={pct >= 100 ? 'income' : 'primary'} />
                    </Pressable>
                  ))}
                </Card>
              )}
              <T v="caption" color="inkTertiary">{t('goal.list.note')}</T>
              <Button kind="secondary" label={t('goal.new')} onPress={() => router.push('/goals/new')} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
