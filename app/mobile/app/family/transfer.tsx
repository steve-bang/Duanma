/**
 * Mục đích: chuyển quyền Chủ nhóm (FAM-15) — chọn một thành viên, chủ cũ thành Thành viên.
 * Quy tắc: FAM-BR-012 (luôn đúng một Chủ nhóm); chỉ Chủ nhóm dùng được.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Check, Info } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Avatar } from '@/components/familyUi';
import { domainErrorKey } from '@/logic/authErrors';
import { memberInitial, memberName, transferCandidates } from '@/logic/familyVm';
import { Button, Card, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function FamilyTransfer() {
  const router = useRouter();
  const th = useTheme();
  const { family, bump, userId } = useRuntime();
  const v = family?.view() ?? null;
  const cands = v ? transferCandidates(v.members, userId ?? '') : [];
  const [pick, setPick] = useState<string | undefined>();
  const [err, setErr] = useState<MessageKey>();
  if (!v) return null;
  const chosen = cands.find((c) => c.userId === (pick ?? cands[0]?.userId));
  const go = () => {
    if (!chosen) return;
    try {
      family?.transferOwnership(chosen.userId);
      bump();
      router.replace('/family');
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={t('family.transfer.title')} onBack={() => router.back()} />
      {cands.length === 0 ? (
        <T color="inkSecondary">{t('family.transfer.none')}</T>
      ) : (
        <>
          <T color="inkSecondary">{t('family.transfer.body')}</T>
          <View accessibilityRole="radiogroup" style={{ gap: th.s.ssm }}>
            {cands.map((c, i) => {
              const on = c.userId === chosen?.userId;
              return (
                <Pressable
                  key={c.userId}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${memberName(c.email)}, ${t(`family.role.${c.role}` as MessageKey)}`}
                  onPress={() => setPick(c.userId)}
                  style={{
                    minHeight: MIN_TOUCH + 12, flexDirection: 'row', alignItems: 'center', gap: th.s.s12, padding: th.s.smd, borderRadius: th.r.md,
                    backgroundColor: on ? th.c.primaryTint : th.c.surface, borderWidth: on ? 2 : 1, borderColor: on ? th.c.primary : th.c.borderControl,
                  }}
                >
                  <Avatar initial={memberInitial(c.email)} seed={i + 1} />
                  <View style={{ flex: 1 }}>
                    <T>{memberName(c.email)}</T>
                    <T v="caption" color="inkSecondary">
                      {t(`family.role.${c.role}` as MessageKey)}
                    </T>
                  </View>
                  {on && <Check size={20} color={th.c.primary} />}
                </Pressable>
              );
            })}
          </View>
          <Card style={{ flexDirection: 'row', gap: th.s.ssm, backgroundColor: th.c.primaryTint, borderColor: th.c.primary }}>
            <Info size={18} color={th.c.primary} />
            <T v="secondary" color="primary" style={{ flex: 1 }}>
              {t('family.transfer.info')}
            </T>
          </Card>
          {err && (
            <T v="secondary" color="error" accessibilityLiveRegion="polite">
              {t(err)}
            </T>
          )}
          <Button label={chosen ? tf('family.transfer.action', { name: memberName(chosen.email) }) : t('family.transfer.title')} onPress={go} />
        </>
      )}
      <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
    </Screen>
  );
}
