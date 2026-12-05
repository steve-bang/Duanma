/**
 * Mục đích: Quyền riêng tư nhóm (FAM-13) — dữ liệu nào đang chia sẻ, dữ liệu nào không bao giờ chia sẻ.
 * Quy tắc: FAM-BR-004/008 (dừng chia sẻ chỉ ẩn tài khoản khỏi nhóm, giao dịch đã ghi không bị xóa).
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { EyeOff, Landmark } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/settingsRows';
import { domainErrorKey } from '@/logic/authErrors';
import { Card, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function FamilyPrivacy() {
  const router = useRouter();
  const th = useTheme();
  const { family, bump } = useRuntime();
  const [err, setErr] = useState<MessageKey>();
  const v = family?.view() ?? null;
  if (!v) return null;
  const mine = (family?.sharedOverview() ?? []).filter((i) => i.isMine);
  const stop = (id: string) => {
    try {
      family?.setAccountShared(id, false);
      setErr(undefined);
      bump();
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={t('family.privacy.title')} onBack={() => router.back()} />
      <T v="secondary" color="inkSecondary" accessibilityRole="header">
        {tf('family.privacy.sharing', { name: v.group.name })}
      </T>
      {mine.length === 0 ? (
        <T color="inkSecondary">{t('family.privacy.nothing')}</T>
      ) : (
        <Card style={{ padding: 0 }}>
          {mine.map((i, k) => (
            <View key={i.accountId} style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 64, paddingHorizontal: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
              <View style={{ width: 40, height: 40, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                <Landmark size={20} color={th.c.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <T numberOfLines={1}>{i.name}</T>
                <T v="caption" color="inkTertiary">
                  {t('family.privacy.data')}
                </T>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${t('family.unshare')}: ${i.name}`} onPress={() => stop(i.accountId)} style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}>
                <T v="secondary" color="error">
                  {t('family.unshare')}
                </T>
              </Pressable>
            </View>
          ))}
        </Card>
      )}
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      <SettingsGroup title={t('family.privacy.never')}>
        <SettingsRow icon={EyeOff} title={t('family.privacy.n1')} subtitle={t('family.privacy.n1_hint')} />
        <SettingsRow icon={EyeOff} title={t('family.privacy.n2')} />
        <SettingsRow icon={EyeOff} title={t('family.privacy.n3')} />
      </SettingsGroup>
      <T v="caption" color="inkTertiary">
        {t('family.privacy.note')}
      </T>
    </Screen>
  );
}
