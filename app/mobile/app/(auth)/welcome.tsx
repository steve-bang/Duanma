/**
 * Mục đích: màn chào AUTH-01 — giới thiệu một câu giá trị, lối vào Tạo tài khoản / Đăng nhập.
 * Phụ thuộc: ui, TermsText, i18n.
 */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { ShieldCheck, Wallet } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { Button, Card, Screen, T } from '@/components/ui';
import { TermsText } from '@/components/termsText';
import { useTheme } from '@/theme';

export default function Welcome() {
  const th = useTheme();
  const router = useRouter();
  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: th.s.smd, paddingTop: th.s.s20 }}>
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 18,
            backgroundColor: th.c.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Wallet color={th.c.onPrimary} size={32} />
        </View>
        <T v="pageTitle" accessibilityRole="header" style={{ textAlign: 'center' }}>
          {t('welcome.headline')}
        </T>
        <T color="inkSecondary" style={{ textAlign: 'center' }}>
          {t('welcome.subtitle')}
        </T>
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, backgroundColor: th.c.primaryTint }}>
        <ShieldCheck color={th.c.primary} size={24} />
        <View style={{ flex: 1 }}>
          <T v="secondary" color="inkSecondary">
            {t('welcome.privacy')}
          </T>
        </View>
      </Card>
      <Button label={t('welcome.create')} onPress={() => router.push('/(auth)/register')} />
      <Button kind="secondary" label={t('welcome.have_account')} onPress={() => router.push('/(auth)/login')} />
      <TermsText template="welcome.terms_note" v="caption" />
    </Screen>
  );
}
