/**
 * Mục đích: Tài sản ròng = Tiền + Tài sản khác − Nợ; danh sách tài sản và khoản nợ; lối vào thêm/chi tiết.
 * Quy tắc: NW-BR-001..013 (âm được phép, tài khoản/nợ lưu trữ vẫn tính, thiếu tỷ giá ghi chú), GBR-013.
 * Phụ thuộc: logic/wealthVm, useData, ui.
 */
import { t, tf } from '@pfm/i18n';
import { ChevronRight, House, Landmark, Wallet } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Pressable, View } from 'react-native';
import { netWorthHistory } from '@pfm/domain';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { buildWealth, wealthBreakdown } from '@/logic/wealthVm';
import { NetWorthHowSheet } from '@/components/netWorthSheet';
import { BarChart, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Wealth() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [how, setHow] = useState(false);
  const m = (v: number, c = cfg.baseCurrency) => formatMoney(v, c, cfg, hide);
  const today = localToday(new Date());
  return (
    <Screen>
      <PageHeader title={t('wealth.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const w = buildWealth(d.accounts, d.txns, d.assets, d.liabilities, d.liabilityChanges, d.rates, today, cfg);
          const bd = wealthBreakdown(w, d.accounts);
          const hist = netWorthHistory(
            { accounts: d.accounts, txns: d.txns, assets: d.assets, liabilities: d.liabilities, valuations: d.assetValuations, changes: d.liabilityChanges, rates: d.rates },
            cfg.netWorthHistoryMonths,
            today,
            cfg,
          );
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <T v="secondary" color="inkSecondary">{t('wealth.title')}</T>
                <MoneyText v="amountLg" text={m(w.nw.netWorthMinor)} kind={bd.negative ? 'expense' : 'neutral'} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: th.s.sxs }}>
                  <T v="caption" color="inkTertiary">{`${tf('wealth.as_of', { date: formatDate(today) })} ·`}</T>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('wealth.how_title')} onPress={() => setHow(true)} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <T v="caption" color="primary">{t('wealth.how_link')}</T>
                  </Pressable>
                </View>
                {w.nw.notes.length > 0 && <T v="caption" color="inkTertiary">{t('home.fx_note')}</T>}
              </Card>
              {bd.negative && (
                <View
                  accessibilityRole="alert"
                  style={{ padding: th.s.smd, borderRadius: th.r.md, borderWidth: 1, borderColor: th.c.warningFill, backgroundColor: th.c.warningTint }}
                >
                  <T v="secondary" color="warning">{t('wealth.negative_note')}</T>
                </View>
              )}
              <Card style={{ padding: 0 }}>
                <BreakdownRow
                  tile="cash"
                  title={t('wealth.cash_short')}
                  sub={tf('wealth.count_accounts', { n: bd.accountCount })}
                  text={`+${m(w.nw.cashMinor)}`}
                  kind="income"
                  onPress={() => router.push('/accounts')}
                />
                <BreakdownRow tile="asset" title={t('asset.title')} sub={tf('wealth.count_assets', { n: bd.assetCount })} text={`+${m(w.nw.otherAssetsMinor)}`} kind="income" top onPress={() => router.push('/wealth/assets')} />
                <BreakdownRow tile="debt" title={t('wealth.liabilities')} sub={tf('wealth.count_liabilities', { n: bd.liabilityCount })} text={`−${m(w.nw.liabilitiesMinor)}`} kind="expense" top onPress={() => router.push('/wealth/liabilities')} />
              </Card>
              <Card>
                <BarChart
                  title={tf('wealth.history_n', { n: cfg.netWorthHistoryMonths })}
                  format={(v) => m(v)}
                  data={hist.map((p) => ({ label: p.month.slice(5), value: p.netWorth.netWorthMinor }))}
                />
              </Card>
              <Pressable accessibilityRole="link" onPress={() => router.push('/wealth/history')} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T color="primary">{t('wealth.history_more')}</T>
              </Pressable>
              <T v="caption" color="inkTertiary">{t('wealth.history.note')}</T>

              <NetWorthHowSheet
                visible={how}
                onClose={() => setHow(false)}
                rows={[
                  { label: t('wealth.cash'), text: m(w.nw.cashMinor) },
                  { label: t('wealth.assets'), text: m(w.nw.otherAssetsMinor) },
                  { label: t('wealth.liabilities'), text: `−${m(w.nw.liabilitiesMinor)}` },
                  { label: t('wealth.title'), text: m(w.nw.netWorthMinor), strong: true },
                ]}
              />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}

const TILE = {
  cash: { Icon: Wallet, tint: 'incomeTint', ink: 'income' },
  asset: { Icon: House, tint: 'incomeTint', ink: 'income' },
  debt: { Icon: Landmark, tint: 'expenseTint', ink: 'expense' },
} as const;

function Tile({ kind }: { kind: keyof typeof TILE }) {
  const th = useTheme();
  const { Icon, tint, ink } = TILE[kind];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: th.c[tint] }}
    >
      <Icon color={th.c[ink]} size={20} />
    </View>
  );
}

/** Dòng một dòng trong danh sách: ô biểu tượng, tên, dòng phụ, giá trị bên phải; bấm được khi có `onPress`. */
function WealthRow({
  tile, title, sub, right, onPress, top, dim,
}: {
  tile: keyof typeof TILE; title: string; sub: string; right: React.ReactNode; onPress?: () => void; top?: boolean; dim?: boolean;
}) {
  const th = useTheme();
  const body = (
    <View
      style={{
        flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 60, paddingHorizontal: th.s.smd, paddingVertical: th.s.ssm,
        borderTopWidth: top ? 1 : 0, borderTopColor: th.c.hairline, opacity: dim ? 0.6 : 1,
      }}
    >
      <Tile kind={tile} />
      <View style={{ flex: 1 }}>
        <T numberOfLines={1} style={{ fontWeight: '500' }}>{title}</T>
        <T v="caption" color="inkTertiary" numberOfLines={1}>{sub}</T>
      </View>
      {right}
      {onPress && <ChevronRight color={th.c.inkTertiary} size={20} />}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${sub}`} onPress={onPress}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

function BreakdownRow({
  tile, title, sub, text, kind, onPress, top,
}: {
  tile: keyof typeof TILE; title: string; sub: string; text: string; kind: 'income' | 'expense'; onPress?: () => void; top?: boolean;
}) {
  return <WealthRow tile={tile} title={title} sub={sub} right={<MoneyText text={text} kind={kind} />} onPress={onPress} top={top} />;
}
