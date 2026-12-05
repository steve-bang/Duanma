/**
 * Mục đích: tab Cài đặt (SET-01, canvas c14) — thẻ hồ sơ (chữ cái đầu, tên, email, gói), lối vào các màn quản lý tài chính và cài đặt gom theo nhóm,
 * khóa sinh trắc (theo cờ cấu hình), đăng xuất.
 * Phụ thuộc: AppRuntime, logic/profileVm, components/settingsRows.
 */
import { currentPlan } from '@pfm/config';
import { t, tf } from '@pfm/i18n';
import {
  ChartLine, ChartPie, Coins, Crown, LogOut, Lock, Repeat, SlidersHorizontal, Target, TrendingUp,
  Users, Wallet,
} from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Switch, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/settingsRows';
import { Card, Screen, T } from '@/components/ui';
import { profileCard } from '@/logic/profileVm';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Profile() {
  const rt = useRouter();
  const th = useTheme();
  const { cfg, auth, userId, biometricEnabled, setBiometric, signOut } = useRuntime();
  const { state } = useData();
  const card = useMemo(() => profileCard(userId ? auth.profile(userId) : undefined), [auth, userId]);
  const plan = t(`premium.plan.${currentPlan(cfg)}`);
  const accountCount = state.kind === 'ready' ? state.data.accounts.filter((a) => !a.archived).length : null;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('profile.title')}
      </T>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.smd }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ width: 52, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: th.c.primaryTint }}
        >
          <T v="sectionTitle" color="primary">
            {card.initial}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T v="cardTitle" numberOfLines={1}>
            {card.name}
          </T>
          <T v="caption" color="inkTertiary" numberOfLines={1}>
            {card.email}
          </T>
        </View>
        <View style={{ paddingHorizontal: th.s.ssm, paddingVertical: 2, borderRadius: th.r.sm, backgroundColor: th.c.primaryTint }}>
          <T v="caption" color="primary" style={{ fontWeight: '600' }}>
            {plan}
          </T>
        </View>
      </Card>
      <SettingsGroup title={t('profile.group.finance')}>
        <SettingsRow
          icon={Wallet}
          title={t('account.list')}
          subtitle={accountCount === null ? undefined : tf('profile.accounts_count', { n: accountCount })}
          onPress={() => rt.push('/accounts')}
        />
        <SettingsRow icon={ChartPie} title={t('profile.categories')} onPress={() => rt.push('/categories')} />
        <SettingsRow icon={TrendingUp} title={t('profile.wealth')} onPress={() => rt.push('/wealth')} />
        <SettingsRow icon={Repeat} title={t('profile.recurring')} onPress={() => rt.push('/recurring')} />
        <SettingsRow icon={Target} title={t('profile.goals')} onPress={() => rt.push('/goals')} />
        <SettingsRow icon={ChartLine} title={t('profile.forecast')} onPress={() => rt.push('/forecast')} />
        <SettingsRow icon={Coins} title={t('profile.rates')} onPress={() => rt.push('/rates')} />
      </SettingsGroup>
      <SettingsGroup title={t('profile.group.settings')}>
        <SettingsRow icon={Crown} title={t('profile.premium')} subtitle={plan} onPress={() => rt.push('/premium')} />
        <SettingsRow icon={Users} title={t('profile.family')} onPress={() => rt.push('/family')} />
        <SettingsRow icon={SlidersHorizontal} title={t('profile.settings')} onPress={() => rt.push('/settings')} />
        {cfg.featureFlags.biometricLogin && (
          <SettingsRow
            icon={Lock}
            title={t('auth.biometric')}
            right={
              <View style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
                <Switch
                  accessibilityLabel={t('auth.biometric')}
                  value={biometricEnabled}
                  onValueChange={(v) => void setBiometric(v)}
                />
              </View>
            }
          />
        )}
      </SettingsGroup>
      <Card style={{ padding: 0 }}>
        <SettingsRow icon={LogOut} title={t('auth.logout')} onPress={() => void signOut()} danger />
      </Card>
    </Screen>
  );
}
