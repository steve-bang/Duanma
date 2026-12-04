/**
 * Mục đích: gốc ứng dụng — cung cấp runtime, điều hướng theo trạng thái phiên (chưa đăng nhập / khóa / sẵn sàng).
 * Quy tắc liên quan: 4.9 (phiên, khóa sinh trắc). Phụ thuộc: expo-router, AppRuntime, theme.
 */
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { T } from '@/components/ui';
import { ActivityIndicator, AppState, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { t } from '@pfm/i18n';
import { AppRuntimeProvider, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

function Gate() {
  const { status } = useRuntime();
  const seg = useSegments() as string[];
  const router = useRouter();
  const th = useTheme();
  useEffect(() => {
    if (status === 'booting') return;
    const inAuth = seg[0] === '(auth)';
    if (status === 'signedOut' && !(inAuth && seg[1] !== 'unlock')) router.replace('/(auth)/login');
    else if (status === 'locked' && seg[1] !== 'unlock') router.replace('/(auth)/unlock');
    else if (status === 'ready' && inAuth) router.replace('/(tabs)/home');
  }, [status, seg, router]);
  if (status === 'booting')
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: th.c.canvas }}>
        <ActivityIndicator color={th.c.primary} />
      </View>
    );
  return <Stack screenOptions={{ headerShown: false }} />;
}

/** Thanh trạng thái theo chế độ sáng/tối thực dùng (kể cả khi người dùng ghi đè hệ thống). */
function ThemedStatusBar() {
  const th = useTheme();
  return <StatusBar style={th.dark ? 'light' : 'dark'} />;
}

/**
 * Che nội dung khi ứng dụng không ở tiền cảnh (trình chuyển ứng dụng) để không lộ số dư (canvas 15.1).
 * Bật/tắt bằng cờ cấu hình `privacyMask`; chỉ che khi đã đăng nhập.
 */
function PrivacyMask() {
  const { cfg, status } = useRuntime();
  const th = useTheme();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const s = AppState.addEventListener('change', (st) => setActive(st === 'active'));
    return () => s.remove();
  }, []);
  if (!cfg.featureFlags.privacyMask || active || status === 'signedOut' || status === 'booting')
    return null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: th.c.canvas,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <T v="sectionTitle">{t('privacy.masked')}</T>
    </View>
  );
}

export default function Root() {
  return (
    <SafeAreaProvider>
      <AppRuntimeProvider>
        <ThemedStatusBar />
        <Gate />
        <PrivacyMask />
      </AppRuntimeProvider>
    </SafeAreaProvider>
  );
}
