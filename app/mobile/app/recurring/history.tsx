/**
 * Mục đích: Lịch sử các lần của một quy tắc (REC-08): ngày, nhãn trạng thái, số tiền; chạm lần đã ghi → chi tiết giao dịch.
 * Quy tắc: REC-BR-005/008. Phụ thuộc: logic/recurringHistory, useData, ui.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { moneyKind } from '@/logic/recurringVm';
import React from 'react';
import { Pressable, View } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { formatDate, formatMoney } from '@/logic/format';
import { buildHistory } from '@/logic/recurringHistory';
import { Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function RecurringHistory() {
  const { ruleId } = useLocalSearchParams<{ ruleId: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  return (
    <Screen>
      <PageHeader title={t('recurring.history.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const rule = d.rules.find((r) => r.id === ruleId);
          const rows = buildHistory(d.occurrences, ruleId ?? '');
          return (
            <>
              {rule && <T v="sectionTitle">{rule.name}</T>}
              {rows.length === 0 ? (
                <T color="inkSecondary">{t('recurring.history.empty')}</T>
              ) : (
                <Card style={{ padding: 0 }}>
                  {rows.map(({ occurrence: o, key, tone }, k) => {
                    const cur = d.accounts.find((a) => a.id === o.snapshot.accountId)?.currency ?? cfg.baseCurrency;
                    const go = () => {
                      if (o.txnId) router.push({ pathname: '/txn/detail', params: { id: o.txnId } });
                    };
                    return (
                      <Pressable
                        key={`${o.dueDate}-${k}`}
                        accessibilityRole={o.txnId ? 'button' : undefined}
                        onPress={go}
                        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: th.s.smd, minHeight: 60, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}
                      >
                        <View style={{ gap: 4 }}>
                          <T>{formatDate(o.dueDate)}</T>
                          <StatusTag tone={tone} text={t(`recurring.occ.${key}` as MessageKey)} />
                        </View>
                        <MoneyText kind={moneyKind(o.snapshot.kind)} text={`${o.snapshot.kind === 'income' ? '+' : '−'}${formatMoney(o.snapshot.amountMinor, cur, cfg)}`} />
                      </Pressable>
                    );
                  })}
                </Card>
              )}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
