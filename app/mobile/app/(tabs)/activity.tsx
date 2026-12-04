/**
 * Mục đích: danh sách giao dịch (mới nhất trước), xóa mềm + hoàn tác (không xóa cứng).
 * Quy tắc: TXN-BR-0xx (xóa mềm, khôi phục), GBR (không xóa vĩnh viễn dữ liệu người dùng).
 * Phụ thuộc: useData, LedgerService, ui.
 */
import { t } from '@pfm/i18n';
import { Trash2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable } from 'react-native';
import { formatDate } from '@/logic/format';
import { describeTxn } from '@/logic/txnRow';
import { readyOrEmpty } from '@/logic/screenState';
import { Card, IconButton, MoneyText, Screen, StateView, T, Button } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Activity() {
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const th = useTheme();
  const router = useRouter();
  const [undo, setUndo] = useState<string | null>(null);
  const shown =
    state.kind === 'ready' ? readyOrEmpty(state.data, state.data.txns.length === 0) : state;
  const del = (id: string, version: number) =>
    Alert.alert(t('activity.delete_confirm'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          ledger?.deleteTxn(id, version);
          setUndo(id);
          bump();
        },
      },
    ]);
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('activity.title')}
      </T>
      {undo && (
        <Card
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <T v="secondary">{t('txn.deleted')}</T>
          <Button
            kind="secondary"
            label={t('common.undo')}
            onPress={() => {
              ledger?.restoreTxn(undo);
              setUndo(null);
              bump();
            }}
          />
        </Card>
      )}
      <StateView
        state={shown}
        onRetry={reload}
        empty={{ title: t('activity.empty.title'), body: t('activity.empty.body') }}
      >
        {(d) => {
          return (
            <>
              {[...d.txns]
                .sort((a, b) =>
                  a.date < b.date
                    ? 1
                    : a.date > b.date
                      ? -1
                      : b.createdAt.localeCompare(a.createdAt),
                )
                .map((x) => {
                  const row = describeTxn(x, d.accounts, d.categories, cfg);
                  return (
                    <Card
                      key={x.id}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.smd }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${t('txn.edit')} ${formatDate(x.date)}`}
                        onPress={() => router.push({ pathname: '/txn/[id]', params: { id: x.id } })}
                        style={{ flex: 1, minHeight: 44 }}
                      >
                        <MoneyText kind={row.kind} text={row.amountText} />
                        <T v="secondary" color="inkSecondary">
                          {row.subtitle}
                        </T>
                        <T v="caption" color="inkTertiary">
                          {formatDate(x.date)}
                        </T>
                      </Pressable>
                      <IconButton
                        label={`${t('common.delete')} ${formatDate(x.date)}`}
                        onPress={() => del(x.id, x.version)}
                      >
                        <Trash2 color={th.c.inkSecondary} size={20} />
                      </IconButton>
                    </Card>
                  );
                })}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
