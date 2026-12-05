/**
 * Mục đích: danh sách tài khoản theo canvas ACC-01 — tổng số dư, dòng có biểu tượng loại tài khoản, mục đã lưu trữ.
 * Quy tắc: ACC-BR-006 (số dư tính từ số dư ban đầu + giao dịch), ACC-BR-008..010 (lưu trữ ở màn chi tiết, không xóa cứng).
 * Phụ thuộc: accountList (logic thuần), AccountTile, ui.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Archive, ChevronRight, Plus } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AccountTile } from '@/components/accountIcon';
import { accountList, type AccountRowVm } from '@/logic/accountsVm';
import { formatMoney, localToday } from '@/logic/format';
import { readyOrEmpty } from '@/logic/screenState';
import { Button, Card, IconButton, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function Accounts() {
  const th = useTheme();
  const router = useRouter();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [showArchived, setShowArchived] = useState(false);
  const shown =
    state.kind === 'ready' ? readyOrEmpty(state.data, state.data.accounts.length === 0) : state;
  const add = () => router.push('/accounts/new');

  const row = (r: AccountRowVm, i: number) => (
    <Pressable
      key={r.account.id}
      accessibilityRole="button"
      accessibilityLabel={`${r.account.name}, ${t(`account.kind.${r.account.kind}`)}`}
      onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: r.account.id } })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: th.s.s12,
        minHeight: 64,
        paddingHorizontal: th.s.smd,
        borderTopWidth: i === 0 ? 0 : 1,
        borderTopColor: th.c.hairline,
        opacity: r.account.archived ? 0.7 : 1,
      }}
    >
      <AccountTile kind={r.account.kind} />
      <View style={{ flex: 1 }}>
        <T numberOfLines={1}>{r.account.name}</T>
        <T v="caption" color="inkTertiary" numberOfLines={1}>
          {t(`account.kind.${r.account.kind}`)}
        </T>
      </View>
      <MoneyText text={formatMoney(r.balanceMinor, r.account.currency, cfg, hide)} />
      <ChevronRight color={th.c.inkTertiary} size={20} />
    </Pressable>
  );

  return (
    <Screen>
      <PageHeader
        title={t('account.list')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('account.new')} onPress={add}>
            <Plus color={th.c.ink} size={24} />
          </IconButton>
        }
      />
      <StateView
        state={shown}
        onRetry={reload}
        empty={{ title: t('home.empty.title'), body: t('home.empty.body') }}
      >
        {(d) => {
          const vm = accountList(d.accounts, d.txns, d.rates, localToday(new Date()), cfg);
          return (
            <>
              <View style={{ gap: th.s.sxs }}>
                <T v="secondary" color="inkSecondary">
                  {t('account.total_balance')}
                </T>
                <MoneyText v="amountLg" text={formatMoney(vm.totalMinor, cfg.baseCurrency, cfg, hide)} />
                {vm.notes.length > 0 && (
                  <T v="caption" color="inkTertiary">
                    {t('home.fx_note')}
                  </T>
                )}
              </View>
              {vm.active.length > 0 && (
                <Card style={{ padding: 0, overflow: 'hidden' }}>{vm.active.map(row)}</Card>
              )}
              <T v="caption" color="inkTertiary">
                {t('account.list_note')}
              </T>
              {vm.archived.length > 0 && (
                <Card style={{ padding: 0, overflow: 'hidden' }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showArchived }}
                    onPress={() => setShowArchived((v) => !v)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: th.s.s12,
                      minHeight: MIN_TOUCH + 12,
                      paddingHorizontal: th.s.smd,
                    }}
                  >
                    <Archive color={th.c.inkSecondary} size={22} />
                    <View style={{ flex: 1 }}>
                      <T>{t('account.archived_row')}</T>
                      <T v="caption" color="inkTertiary">
                        {tf('account.archived_count', { n: vm.archived.length })}
                      </T>
                    </View>
                    <ChevronRight
                      color={th.c.inkTertiary}
                      size={20}
                      style={{ transform: [{ rotate: showArchived ? '90deg' : '0deg' }] }}
                    />
                  </Pressable>
                  {showArchived && vm.archived.map((r, i) => row(r, i + 1))}
                </Card>
              )}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('account.new')} onPress={add} />
    </Screen>
  );
}
