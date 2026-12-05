/**
 * Mục đích: danh sách khoản nợ (LIA-01) — tổng dư nợ, dòng có biểu tượng theo loại và "Còn N%" gốc, thêm khoản nợ; trạng thái trống.
 * Quy tắc: NW-BR-012 (khoản nợ lưu trữ vẫn tính vào Tài sản ròng nên tổng gồm cả chúng), LIA-BR-009/014.
 * Phụ thuộc: logic/wealthVm, useData, ui.
 */
import { t, tf } from '@pfm/i18n';
import { Plus } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React from 'react';
import { formatMoney, localToday } from '@/logic/format';
import { buildWealth, liabilityListRows } from '@/logic/wealthVm';
import { WealthListCard, WealthListRow } from '@/components/wealthRows';
import { Button, IconButton, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function Liabilities() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  return (
    <Screen>
      <PageHeader
        title={t('liability.title')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('liability.new')} onPress={() => router.push('/wealth/liability-new')}>
            <Plus color={th.c.ink} size={24} />
          </IconButton>
        }
      />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const w = buildWealth(d.accounts, d.txns, d.assets, d.liabilities, d.liabilityChanges, d.rates, localToday(new Date()), cfg);
          const rows = liabilityListRows(w, cfg);
          if (rows.length === 0)
            return (
              <>
                <T color="inkSecondary">{t('liability.empty')}</T>
                <Button label={t('liability.new')} onPress={() => router.push('/wealth/liability-new')} />
              </>
            );
          const groups = [
            ['active', null],
            ['archived', t('liability.archived_section')],
            ['settled', t('liability.settled')],
          ] as const;
          return (
            <>
              <T v="secondary" color="inkSecondary">{t('liability.total')}</T>
              <MoneyText v="amountLg" kind="expense" text={formatMoney(w.nw.liabilitiesMinor, cfg.baseCurrency, cfg, hide)} />
              {groups.map(([k, title]) => {
                const part = rows.filter((r) => r.group === k);
                if (part.length === 0) return null;
                return (
                  <React.Fragment key={k}>
                    {title && <T v="label" color="inkSecondary">{title}</T>}
                    <WealthListCard>
                      {part.map((r, i) => (
                        <WealthListRow
                          key={r.id}
                          look={r.look}
                          title={r.name}
                          sub={r.typeLabel}
                          amount={<MoneyText kind="expense" text={formatMoney(r.outstandingMinor, r.currency, cfg, hide)} />}
                          amountSub={tf('liability.remaining_pct', { pct: r.remainingPct })}
                          dim={k !== 'active'}
                          top={i > 0}
                          onPress={() => router.push({ pathname: '/wealth/liability/[id]', params: { id: r.id } })}
                        />
                      ))}
                    </WealthListCard>
                  </React.Fragment>
                );
              })}
              <T v="caption" color="inkTertiary">{t('liability.list_note')}</T>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
