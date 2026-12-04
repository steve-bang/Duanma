/** Mục đích: danh sách tài khoản, lưu trữ/bỏ lưu trữ (không xóa cứng, lịch sử giữ nguyên). Quy tắc: ACC-BR-008..010. */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Alert, View } from 'react-native';
import { formatMoney } from '@/logic/format';
import { allBalances } from '@pfm/domain';
import { readyOrEmpty } from '@/logic/screenState';
import { Button, Card, Screen, StateView, T } from '@/components/ui';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Accounts() {
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const guard = useActionError();
  const shown =
    state.kind === 'ready' ? readyOrEmpty(state.data, state.data.accounts.length === 0) : state;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('account.list')}
      </T>
      <Button label={t('account.new')} onPress={() => router.push('/accounts/new')} />
      <ErrorNote error={guard.error} />
      <StateView
        state={shown}
        onRetry={reload}
        empty={{ title: t('home.empty.title'), body: t('home.empty.body') }}
      >
        {(d) => {
          const bal = allBalances(d.accounts, d.txns);
          return (
            <>
              {d.accounts.map((a) => (
                <Card key={a.id} style={{ gap: 8, opacity: a.archived ? 0.6 : 1 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <T>{a.name}</T>
                    <T>{formatMoney(bal.get(a.id) ?? 0, a.currency, cfg, hide)}</T>
                  </View>
                  {a.archived && (
                    <T v="caption" color="inkTertiary">
                      {t('account.archived')}
                    </T>
                  )}
                  <Button
                    kind="secondary"
                    label={t('common.edit')}
                    onPress={() => router.push({ pathname: '/accounts/[id]', params: { id: a.id } })}
                  />
                  <Button
                    kind="secondary"
                    label={a.archived ? t('common.restore') : t('common.archive')}
                    onPress={() => {
                      const doIt = () => {
                        if (guard.run(() => ledger?.setAccountArchived(a.id, !a.archived))) bump();
                      };
                      if (a.archived || !ledger) return doIt();
                      // Cảnh báo hệ quả trước khi lưu trữ: số dư còn lại, định kỳ đang dùng, chia sẻ gia đình.
                      const im = ledger.archiveImpact(a.id);
                      const lines = [
                        im.balanceMinor !== 0
                          ? tf('account.archive.balance', {
                              amount: formatMoney(im.balanceMinor, a.currency, cfg, hide),
                            })
                          : '',
                        im.activeRules > 0 ? tf('account.archive.rules', { n: im.activeRules }) : '',
                        im.shared ? t('account.archive.shared') : '',
                      ].filter(Boolean);
                      if (lines.length === 0) return doIt();
                      Alert.alert(t('account.archive.confirm'), lines.join('\n\n'), [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('common.archive'), onPress: doIt },
                      ]);
                    }}
                  />
                </Card>
              ))}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
