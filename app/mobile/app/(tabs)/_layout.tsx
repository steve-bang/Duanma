/**
 * Mục đích: thanh tab chính theo design — Tổng quan, Giao dịch, Ngân sách, Báo cáo, Cài đặt. Nhãn từ i18n, icon Lucide, màu từ token.
 * Ghi chú: màn Thêm giao dịch không là tab (design không có); mở bằng nút nổi (+) ở Tổng quan và Giao dịch.
 */
import { t } from '@pfm/i18n';
import { Tabs } from 'expo-router';
import { BarChart3, Home, List, Settings, Wallet } from 'lucide-react-native';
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
      <Tabs.Screen name="budgets" options={{ title: t('tab.budgets'), tabBarIcon: icon(Wallet) }} />
      <Tabs.Screen
        name="reports"
        options={{ title: t('tab.reports'), tabBarIcon: icon(BarChart3) }}
      />
      <Tabs.Screen name="profile" options={{ title: t('tab.profile'), tabBarIcon: icon(Settings) }} />
      <Tabs.Screen name="add" options={{ title: t('tab.add'), href: null }} />
    </Tabs>
  );
}
