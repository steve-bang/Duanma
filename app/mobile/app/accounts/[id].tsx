/**
 * Mục đích: chi tiết tài khoản theo canvas ACC-02 — số dư hiện tại, Chuyển / Điều chỉnh, giao dịch gần đây, menu Sửa/Lưu trữ.
 * Quy tắc: ACC-BR-008..010 (lưu trữ, không xóa cứng; cảnh báo hệ quả trước khi lưu trữ), ACC-BR-011/012 (điều chỉnh ở màn Sửa).
 * Phụ thuộc: accountTxns/recentRows (logic thuần), LedgerService, ui.
 */
import { t, tf } from '@pfm/i18n';
import { allBalances } from '@pfm/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeftRight, MoreVertical, SlidersHorizontal } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { ErrorNote, useActionError } from '@/components/actionError';
import { AccountForecastBanner } from '@/components/forecastBlocks';
import { RecentRowsCard } from '@/components/recentRowsCard';
import { accountTxns, foreignInfo } from '@/logic/accountsVm';
import { StatusTag } from '@/components/statusTag';
import { formatRate } from '@/logic/rateInput';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { recentRows } from '@/logic/homeVm';
import { Button, Card, IconButton, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function AccountDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const th = useTheme();
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const guard = useActionError();
  const [menu, setMenu] = useState(false);
  const account = state.kind === 'ready' ? state.data.accounts.find((a) => a.id === id) : undefined;

  const archive = () => {
    if (!ledger || !account) return;
    const doIt = () => {
      if (guard.run(() => ledger.setAccountArchived(account.id, !account.archived))) {
        bump();
        setMenu(false);
      }
    };
    if (account.archived) return doIt();
    // Cảnh báo hệ quả trước khi lưu trữ: số dư còn lại, định kỳ đang dùng, chia sẻ gia đình.
    const im = ledger.archiveImpact(account.id);
    const lines = [
      im.balanceMinor !== 0
        ? tf('account.archive.balance', {
            amount: formatMoney(im.balanceMinor, account.currency, cfg, hide),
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
  };

  return (
    <Screen>
      <PageHeader
        title={account?.name ?? t('account.list')}
        onBack={() => router.back()}
        right={
          account && (
            <IconButton label={t('account.menu')} onPress={() => setMenu((v) => !v)}>
              <MoreVertical color={th.c.ink} size={24} />
            </IconButton>
          )
        }
      />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const a = d.accounts.find((x) => x.id === id);
          if (!a) return <T>{t('error.account_missing')}</T>;
          const bal = allBalances(d.accounts, d.txns).get(a.id) ?? 0;
          const fx = foreignInfo(a, bal, d.rates, localToday(new Date()), cfg);
          const rows = recentRows(
            accountTxns(a.id, d.txns),
            d.accounts,
            d.categories,
            localToday(new Date()),
            cfg.home.recentCount,
            cfg,
          );
          const action = (label: string, icon: React.ReactNode, onPress: () => void) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={onPress}
              style={{
                flex: 1,
                minHeight: MIN_TOUCH,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: th.s.ssm,
                borderRadius: th.r.sm,
                borderWidth: 1,
                borderColor: th.c.borderControl,
                backgroundColor: th.c.surface,
              }}
            >
              {icon}
              <T color="ink">{label}</T>
            </Pressable>
          );
          return (
            <>
              {menu && (
                <Card style={{ gap: th.s.ssm }}>
                  <Button
                    kind="secondary"
                    label={t('account.edit')}
                    onPress={() => router.push({ pathname: '/accounts/edit', params: { id: a.id } })}
                  />
                  <Button
                    kind="secondary"
                    label={a.archived ? t('common.restore') : t('common.archive')}
                    onPress={archive}
                  />
                </Card>
              )}
              <ErrorNote error={guard.error} />
              <Card style={{ gap: th.s.ssm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <T v="secondary" color="inkSecondary">
                    {t('account.current_balance')}
                  </T>
                  <View
                    style={{
                      paddingHorizontal: th.s.ssm,
                      paddingVertical: 2,
                      borderRadius: th.r.sm,
                      backgroundColor: th.c.primaryTint,
                    }}
                  >
                    <T v="caption" color="primary">
                      {a.archived ? t('account.archived') : t(`account.kind.${a.kind}`)}
                    </T>
                  </View>
                </View>
                <MoneyText v="amountLg" text={formatMoney(bal, a.currency, cfg, hide)} />
                {fx && fx.convertedMinor !== undefined && fx.rate && (
                  <>
                    <T color="inkSecondary">{tf('account.fx.approx', { amount: formatMoney(fx.convertedMinor, cfg.baseCurrency, cfg, hide) })}</T>
                    <View style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'center', flexWrap: 'wrap' }}>
                      <T v="caption" color="inkTertiary">{tf('account.fx.rate', { cur: a.currency, rate: formatRate(fx.rate.value) + ' ' + (cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.symbol ?? cfg.baseCurrency), date: formatDate(fx.rate.asOf) })}</T>
                      {fx.rate.source === 'auto' && fx.rate.ageDays > cfg.fxStaleAfterDays && <StatusTag tone="warning" text={tf('rates.tag.stale', { n: fx.rate.ageDays })} />}
                    </View>
                  </>
                )}
                {fx && !fx.rate && (
                  <>
                    <T color="warning">{tf('account.fx.missing', { cur: a.currency })}</T>
                    <Button kind="secondary" label={tf('account.fx.enter_rate', { cur: a.currency })} onPress={() => router.push('/rates')} />
                  </>
                )}
              </Card>
              {fx && <T v="caption" color="inkTertiary">{tf('account.fx.note', { cur: a.currency })}</T>}
              {!a.archived && <AccountForecastBanner d={d} accountId={a.id} />}
              {!a.archived && (
                <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                  {action(
                    t('account.action.transfer'),
                    <ArrowLeftRight color={th.c.ink} size={18} />,
                    () => router.push({ pathname: '/(tabs)/add', params: { transferFrom: a.id } }),
                  )}
                  {action(
                    t('account.action.adjust'),
                    <SlidersHorizontal color={th.c.ink} size={18} />,
                    () => router.push({ pathname: '/accounts/edit', params: { id: a.id } }),
                  )}
                </View>
              )}
              <T v="sectionTitle" accessibilityRole="header">
                {t('home.recent')}
              </T>
              {rows.length === 0 ? (
                <T color="inkSecondary">{t('home.recent.empty')}</T>
              ) : (
                <RecentRowsCard rows={rows} hide={hide} onPress={() => router.push('/(tabs)/activity')} />
              )}
              {rows.length > 0 && (
                <Pressable
                  accessibilityRole="link"
                  onPress={() => router.push({ pathname: '/(tabs)/activity', params: { accountId: id } })}
                  style={{ minHeight: MIN_TOUCH, justifyContent: 'center' }}
                >
                  <T color="primary">{t('account.see_all_txns')}</T>
                </Pressable>
              )}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
