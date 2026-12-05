/**
 * Mục đích: Hoạt động của thành viên (FAM-11) — giao dịch trong tài khoản chung, lọc theo người.
 * Quy tắc: FAM-BR-006 (mỗi giao dịch cho biết ai ghi), FAM-BR-004 (chỉ tài khoản được chia sẻ).
 */
import { t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Avatar } from '@/components/familyUi';
import { memberInitial } from '@/logic/familyVm';
import { formatDate, formatMoney } from '@/logic/format';
import { Card, IconButton, MoneyText, PageHeader, Screen, T } from '@/components/ui';
import { Trash2 } from 'lucide-react-native';
import { ConfirmDialog } from '@/components/familyUi';
import { useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function FamilyActivity() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, family, bump } = useRuntime();
  const [del, setDel] = useState<{ accountId: string; id: string } | null>(null);
  const hide = useHideBalances();
  const [who, setWho] = useState<string | undefined>();
  const v = family?.view() ?? null;
  if (!v) return null;
  const list = family?.activity({ userId: who, limit: 100 }) ?? [];
  const chip = (id: string | undefined, label: string) => {
    const on = who === id;
    return (
      <Pressable
        key={id ?? 'all'}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        onPress={() => setWho(id)}
        style={{ minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: th.s.smd, borderRadius: th.r.pill, borderWidth: on ? 2 : 1, borderColor: on ? th.c.primary : th.c.borderControl, backgroundColor: on ? th.c.primaryTint : th.c.surface }}
      >
        <T v="secondary" color={on ? 'primary' : 'ink'}>
          {label}
        </T>
      </Pressable>
    );
  };
  return (
    <Screen>
      <PageHeader title={t('family.activity.title')} onBack={() => router.back()} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}>
        {chip(undefined, t('family.activity.all'))}
        {v.members.map((m) => chip(m.userId, m.name))}
      </View>
      {list.length === 0 ? (
        <T color="inkSecondary">{t('family.activity.empty')}</T>
      ) : (
        <Card style={{ padding: 0 }}>
          {list.map((a, k) => {
            const idx = v.members.findIndex((m) => m.userId === a.byId);
            const title = a.categoryName ?? a.description ?? t(`txn.type.${a.type}` as MessageKey);
            return (
              <View key={`${a.id}-${k}`} style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 64, paddingHorizontal: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                <Avatar initial={memberInitial(a.byName)} seed={idx} />
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{title}</T>
                  <T v="caption" color="inkTertiary" numberOfLines={1}>
                    {tf('family.activity.line', { who: a.byName, date: formatDate(a.date), account: a.accountName })}
                  </T>
                </View>
                <MoneyText kind={a.effectMinor < 0 ? 'expense' : 'income'} text={`${a.effectMinor < 0 ? '−' : '+'}${formatMoney(Math.abs(a.effectMinor), a.currency, cfg, hide)}`} />
                {a.canEdit && (
                  <IconButton label={`${t('family.activity.delete')}: ${title}`} onPress={() => setDel({ accountId: a.accountId, id: a.id })}>
                    <Trash2 size={18} color={th.c.inkTertiary} />
                  </IconButton>
                )}
              </View>
            );
          })}
        </Card>
      )}
      <T v="caption" color="inkTertiary">
        {t('family.activity.note')}
      </T>
      <ConfirmDialog
        visible={!!del}
        icon={Trash2}
        danger
        title={t('family.activity.delete_title')}
        body={t('family.activity.delete_body')}
        actionLabel={t('family.activity.delete')}
        onClose={() => setDel(null)}
        onConfirm={() => {
          const d = del;
          setDel(null);
          if (d) {
            try {
              family?.removeSharedTxn(d.accountId, d.id);
            } catch {
              /* không đủ quyền hoặc đã xóa: danh sách tải lại bên dưới */
            }
            bump();
          }
        }}
      />
    </Screen>
  );
}
