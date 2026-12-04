/**
 * Mục đích: Tài sản ròng = Tiền + Tài sản khác − Nợ; danh sách tài sản và khoản nợ; lối vào thêm/chi tiết.
 * Quy tắc: NW-BR-001..013 (âm được phép, tài khoản/nợ lưu trữ vẫn tính, thiếu tỷ giá ghi chú), GBR-013.
 * Phụ thuộc: logic/wealthVm, useData, ui.
 */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Pressable, View } from 'react-native';
import { netWorthHistory } from '@pfm/domain';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { codeLabel } from '@/logic/labels';
import { buildWealth } from '@/logic/wealthVm';
import { BarChart, Button, Card, MoneyText, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Wealth() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const m = (v: number, c = cfg.baseCurrency) => formatMoney(v, c, cfg, hide);
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{t('wealth.title')}</T>
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const w = buildWealth(d.accounts, d.txns, d.assets, d.liabilities, d.liabilityChanges, d.rates, localToday(new Date()), cfg);
          const link = (path: string, id: string) => () => router.push({ pathname: path as never, params: { id } });
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <T v="label" color="inkSecondary">{t('wealth.title')}</T>
                <MoneyText v="amountLg" text={m(w.nw.netWorthMinor)} />
                <Row label={t('wealth.cash')} text={m(w.nw.cashMinor)} />
                <Row label={t('wealth.assets')} text={m(w.nw.otherAssetsMinor)} />
                <Row label={t('wealth.liabilities')} text={`−${m(w.nw.liabilitiesMinor)}`} />
                {w.nw.notes.length > 0 && <T v="caption" color="inkTertiary">{t('home.fx_note')}</T>}
              </Card>

              <T v="sectionTitle" accessibilityRole="header">{t('wealth.history')}</T>
              {(() => {
                const hist = netWorthHistory(
                  { accounts: d.accounts, txns: d.txns, assets: d.assets, liabilities: d.liabilities, valuations: d.assetValuations, changes: d.liabilityChanges, rates: d.rates },
                  cfg.netWorthHistoryMonths,
                  localToday(new Date()),
                  cfg,
                );
                return (
                  <>
                    <Card>
                      <BarChart
                        title={t('wealth.history')}
                        format={(v) => m(v)}
                        data={hist.map((p) => ({ label: p.month.slice(5), value: p.netWorth.netWorthMinor }))}
                      />
                    </Card>
                    {hist.map((p) => (
                      <Card key={p.month} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <T v="secondary" color="inkSecondary">{`${p.month} · ${t('wealth.history.as_of')} ${formatDate(p.asOf)}`}</T>
                        <MoneyText text={m(p.netWorth.netWorthMinor)} kind={p.netWorth.netWorthMinor < 0 ? 'expense' : 'neutral'} />
                      </Card>
                    ))}
                  </>
                );
              })()}
              <T v="caption" color="inkTertiary">{t('wealth.history.note')}</T>

              <T v="sectionTitle">{t('asset.title')}</T>
              <Button label={t('asset.new')} onPress={() => router.push('/wealth/asset-new')} />
              {w.assets.owned.length === 0 && w.assets.archived.length === 0 && (
                <T v="secondary" color="inkSecondary">{t('asset.empty')}</T>
              )}
              {[...w.assets.owned, ...w.assets.archived].map((a) => (
                <Pressable key={a.id} accessibilityRole="button" accessibilityLabel={a.name} onPress={link('/wealth/asset/[id]', a.id)} style={{ minHeight: 44 }}>
                  <Card style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.smd, opacity: a.owned ? 1 : 0.6 }}>
                    <View style={{ flex: 1 }}>
                      <T>{a.name}</T>
                      <T v="caption" color="inkTertiary">{`${codeLabel('asset.type', a.type)}${a.owned ? '' : ` · ${t('asset.archived')}`}`}</T>
                    </View>
                    <MoneyText text={m(a.valueMinor, a.currency)} />
                  </Card>
                </Pressable>
              ))}

              <T v="sectionTitle">{t('liability.title')}</T>
              <Button label={t('liability.new')} onPress={() => router.push('/wealth/liability-new')} />
              {d.liabilities.length === 0 && <T v="secondary" color="inkSecondary">{t('liability.empty')}</T>}
              {([['active', null], ['archived', t('liability.archived_section')], ['settled', t('liability.settled')]] as const).map(([k, title]) =>
                w.liabilities[k].length === 0 ? null : (
                  <React.Fragment key={k}>
                    {title && <T v="label" color="inkSecondary">{title}</T>}
                    {w.liabilities[k].map((r) => (
                      <Pressable key={r.liability.id} accessibilityRole="button" accessibilityLabel={r.liability.name} onPress={link('/wealth/liability/[id]', r.liability.id)} style={{ minHeight: 44 }}>
                        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.smd, opacity: k === 'active' ? 1 : 0.6 }}>
                          <View style={{ flex: 1 }}>
                            <T>{r.liability.name}</T>
                            <T v="caption" color="inkTertiary">{`${codeLabel('liability.type', r.liability.type)} · ${t('liability.paid_pct')} ${Math.round(r.paidPct)}%`}</T>
                          </View>
                          <MoneyText kind="expense" text={m(r.liability.outstandingMinor, r.liability.currency)} />
                        </Card>
                      </Pressable>
                    ))}
                  </React.Fragment>
                ),
              )}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}

function Row({ label, text }: { label: string; text: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <T color="inkSecondary">{label}</T>
      <MoneyText text={text} />
    </View>
  );
}
