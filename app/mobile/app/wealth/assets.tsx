/**
 * Mục đích: danh sách tài sản (AST-01) — tổng giá trị tài sản khác, dòng có biểu tượng theo loại, thêm tài sản; trạng thái trống.
 * Quy tắc: AST-BR-008 (tiền trong tài khoản không nằm ở đây), AST-BR-011/NW-BR-011 (tài sản đã lưu trữ hiện mờ, không tính vào tổng).
 * Phụ thuộc: logic/wealthVm, useData, ui.
 */
import { t } from '@pfm/i18n';
import { Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React from 'react';
import { formatMoney, localToday } from '@/logic/format';
import { assetListRows, buildWealth } from '@/logic/wealthVm';
import { WealthListCard, WealthListRow } from '@/components/wealthRows';
import { Button, IconButton, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function Assets() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  return (
    <Screen>
      <PageHeader
        title={t('asset.title')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('asset.new')} onPress={() => router.push('/wealth/asset-new')}>
            <Plus color={th.c.ink} size={24} />
          </IconButton>
        }
      />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const w = buildWealth(d.accounts, d.txns, d.assets, d.liabilities, d.liabilityChanges, d.rates, localToday(new Date()), cfg);
          const rows = assetListRows(w, cfg);
          if (rows.length === 0)
            return (
              <>
                <T color="inkSecondary">{t('asset.empty')}</T>
                <Button label={t('asset.new')} onPress={() => router.push('/wealth/asset-new')} />
              </>
            );
          return (
            <>
              <T v="secondary" color="inkSecondary">{t('asset.total')}</T>
              <MoneyText v="amountLg" text={formatMoney(w.nw.otherAssetsMinor, cfg.baseCurrency, cfg, hide)} />
              <WealthListCard>
                {rows.map((r, i) => (
                  <WealthListRow
                    key={r.id}
                    look={r.look}
                    title={r.name}
                    sub={r.owned ? r.typeLabel : `${r.typeLabel} · ${t('asset.archived')}`}
                    amount={<MoneyText text={formatMoney(r.valueMinor, r.currency, cfg, hide)} />}
                    dim={!r.owned}
                    top={i > 0}
                    onPress={() => router.push({ pathname: '/wealth/asset/[id]', params: { id: r.id } })}
                  />
                ))}
              </WealthListCard>
              <T v="caption" color="inkTertiary">{t('asset.list_note')}</T>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
