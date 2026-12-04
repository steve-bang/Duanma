/** Mục đích: thanh tab chính (Trang chủ, Hoạt động, Thêm, Báo cáo, Hồ sơ). Nhãn từ i18n, icon Lucide, màu từ token. */
import { t } from '@pfm/i18n';
import { Tabs } from 'expo-router';
import { BarChart3, Home, List, Plus, User } from 'lucide-react-native';
import React from 'react';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const th = useTheme();
  const icon =
    (I: typeof Home) =>
    ({ color, size }: { color: string; size: number }) => <I color={color} size={size} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: th.c.primary,
        tabBarInactiveTintColor: th.c.inkTertiary,
        tabBarStyle: { backgroundColor: th.c.surface, borderTopColor: th.c.hairline },
        tabBarAllowFontScaling: true,
      }}
    >
      <Tabs.Screen name="home" options={{ title: t('tab.home'), tabBarIcon: icon(Home) }} />
      <Tabs.Screen name="activity" options={{ title: t('tab.activity'), tabBarIcon: icon(List) }} />
      <Tabs.Screen name="add" options={{ title: t('tab.add'), tabBarIcon: icon(Plus) }} />
      <Tabs.Screen
        name="reports"
        options={{ title: t('tab.reports'), tabBarIcon: icon(BarChart3) }}
      />
      <Tabs.Screen name="profile" options={{ title: t('tab.profile'), tabBarIcon: icon(User) }} />
    </Tabs>
  );
}
