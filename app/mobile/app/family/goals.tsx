/**
 * Mục đích: Mục tiêu chung của gia đình — danh sách (GOAL-13), thêm do Chủ nhóm.
 * Quy tắc: FAM-BR-010 / GOAL-BR-007 (chỉ vai trò quản lý sửa; thành viên đóng góp).
 */
import { t, tf } from '@pfm/i18n';
import { can } from '@pfm/domain';
import { useRouter } from 'expo-router';
import { Lock, Plus } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { pctOf } from '@/logic/familyForm';
import { formatMoney } from '@/logic/format';
import { Button, Card, IconButton, MoneyText, PageHeader, ProgressBar, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function FamilyGoals() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, family } = useRuntime();
  const hide = useHideBalances();
  const v = family?.view() ?? null;
  if (!v) return null;
  const goals = family?.goals() ?? [];
  const canEdit = can(v.myRole, 'manage_shared_budget', cfg);
  return (
    <Screen>
      <PageHeader
        title={t('family.goals.title')}
        onBack={() => router.back()}
        right={
          canEdit ? (
            <IconButton label={t('family.goal.new')} onPress={() => router.push('/family/goal-new')}>
              <Plus size={22} color={th.c.ink} />
            </IconButton>
          ) : undefined
        }
      />
      {goals.length === 0 && <T color="inkSecondary">{t('family.goals.empty')}</T>}
      {goals.map((g) => (
        <Pressable key={g.id} accessibilityRole="button" accessibilityLabel={g.name} onPress={() => router.push({ pathname: '/family/goal', params: { id: g.id } })}>
          <Card style={{ gap: th.s.ssm }}>
            <T v="cardTitle">{g.name}</T>
            <MoneyText v="sectionTitle" text={formatMoney(g.savedMinor, g.currency, cfg, hide)} />
            <ProgressBar pct={Math.min(100, pctOf(g.savedMinor, g.targetMinor))} />
            <T v="caption" color="inkTertiary">
              {`${tf('family.goal.target_line', { amount: formatMoney(g.targetMinor, g.currency, cfg, hide) })} · ${pctOf(g.savedMinor, g.targetMinor)}%`}
            </T>
          </Card>
        </Pressable>
      ))}
      {canEdit && goals.length === 0 && <Button label={t('family.goal.new')} onPress={() => router.push('/family/goal-new')} />}
      {!canEdit && (
        <View style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'center' }}>
          <Lock size={14} color={th.c.inkTertiary} />
          <T v="caption" color="inkTertiary">
            {t('family.goal.owner_only')}
          </T>
        </View>
      )}
    </Screen>
  );
}
