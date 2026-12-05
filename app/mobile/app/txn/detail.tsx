/**
 * Mục đích: chi tiết giao dịch (ACT-04/05/06) — thẻ tóm tắt (biểu tượng, số tiền lớn, thứ ngày), các dòng thông tin, nhãn "Từ định kỳ", Sửa/Xóa.
 * Quy tắc: TXN-BR-009/010/014/025; xóa mềm qua useTxnDelete (cảnh báo hệ quả). Lịch sử thay đổi (ACT-08) chưa có dữ liệu nên chưa hiển thị.
 * Phụ thuộc: logic/txnEdit.isEditable, useTxnDelete, ledger.refundableRemaining, ui.
 */
import { refundableRemaining, type Txn } from '@pfm/domain';
import { t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeftRight, Info, Undo2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { StatusTag } from '@/components/statusTag';
import { categoryLook } from '@/logic/categoryStyle';
import { formatDate, formatMoney } from '@/logic/format';
import { weekdayOf } from '@/logic/reportDrill';
import { isEditable } from '@/logic/txnEdit';
import { Button, Card, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTxnDelete } from '@/runtime/useTxnDelete';
import { useTheme } from '@/theme';

export default function TxnDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const confirmDelete = useTxnDelete();
  const [fail, setFail] = useState<MessageKey>();
  const shown = state.kind === 'ready' && !state.data.txns.some((x) => x.id === id) ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <PageHeader title={t('txn.detail.title')} onBack={() => router.back()} />
      <StateView state={shown} onRetry={reload} empty={{ title: t('activity.empty.title'), body: t('activity.empty.body') }}>
        {(d) => {
          const x = d.txns.find((y) => y.id === id) as Txn;
          const acc = (aid?: string) => d.accounts.find((a) => a.id === aid);
          const cur = (aid?: string) => acc(aid)?.currency ?? cfg.baseCurrency;
          const mainAcc = x.type === 'transfer' ? x.fromAccountId : x.accountId;
          const amount = x.type === 'adjustment' ? Math.abs(x.deltaMinor) : x.amountMinor;
          const ownAcc = (y: Txn) => (y.type === 'transfer' ? y.fromAccountId : y.accountId);
          const m = (v: number, aid?: string) => formatMoney(v, cur(aid), cfg);
          const cat = 'categoryId' in x && x.categoryId ? d.categories.find((c) => c.id === x.categoryId) : undefined;
          const look = cat ? categoryLook(cat, cfg) : { icon: cfg.categoryStyle.fallbackIcon, color: th.c.inkSecondary };
          const sign = x.type === 'expense' || (x.type === 'adjustment' && x.deltaMinor < 0) ? '−' : x.type === 'transfer' ? '' : '+';
          const kind = sign === '−' ? 'expense' : x.type === 'transfer' ? 'neutral' : 'income';
          const original = x.type === 'refund' && x.refundOfId ? d.txns.find((y) => y.id === x.refundOfId) : undefined;
          const refundable = x.type === 'expense' ? refundableRemaining(x, d.txns) : undefined;
          const rule = x.recurringRuleId ? d.rules.find((r) => r.id === x.recurringRuleId) : undefined;
          const dow = t(`weekday.${weekdayOf(x.date)}` as 'weekday.0');
          const row = (label: string, value: string, first = false) => (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: th.s.smd, borderTopWidth: first ? 0 : 1, borderTopColor: th.c.hairline }}>
              <T color="inkSecondary">{label}</T>
              <T style={{ flexShrink: 1, textAlign: 'right' }}>{value}</T>
            </View>
          );
          let first = true;
          const r = (label: string, value: string | undefined) => {
            if (!value) return null;
            const node = row(label, value, first);
            first = false;
            return <React.Fragment key={label}>{node}</React.Fragment>;
          };
          return (
            <>
              <View style={{ alignItems: 'center', gap: th.s.ssm, paddingVertical: th.s.smd }}>
                {x.type === 'transfer' ? (
                  <View style={{ width: 48, height: 48, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                    <ArrowLeftRight size={24} color={th.c.primary} />
                  </View>
                ) : x.type === 'refund' ? (
                  <View style={{ width: 48, height: 48, borderRadius: th.r.md, backgroundColor: th.c.incomeTint, alignItems: 'center', justifyContent: 'center' }}>
                    <Undo2 size={24} color={th.c.income} />
                  </View>
                ) : (
                  <CategoryTile icon={look.icon} color={look.color} size={48} />
                )}
                <T color="inkSecondary">{t(`txn.type.${x.type}` as MessageKey)}</T>
                <MoneyText v="amountLg" kind={kind} text={`${sign}${m(amount, mainAcc)}`} />
                <T v="caption" color="inkSecondary">{`${dow} · ${formatDate(x.date)}`}</T>
                {x.recurringRuleId && (
                  <Pressable accessibilityRole="button" accessibilityLabel={t('txn.detail.rule_link')} disabled={!rule} onPress={() => router.push({ pathname: '/recurring/[id]', params: { id: x.recurringRuleId! } })} style={{ minHeight: 44, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <StatusTag tone="info" text={t('txn.from_rule')} />
                    {rule && <T color="primary">{rule.name}</T>}
                  </Pressable>
                )}
              </View>
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                {x.type === 'transfer' ? (
                  <>
                    {r(t('txn.detail.from'), acc(x.fromAccountId)?.name)}
                    {r(t('txn.detail.to'), acc(x.toAccountId)?.name)}
                    {x.toAmountMinor !== undefined && r(t('txn.detail.to_amount'), m(x.toAmountMinor, x.toAccountId))}
                  </>
                ) : (
                  <>
                    {r(t('txn.detail.account'), acc(x.accountId)?.name)}
                    {r(t('txn.detail.category'), cat?.name)}
                  </>
                )}
                {r(t('txn.detail.note'), x.description || (x.type === 'adjustment' ? x.reason : undefined) || undefined)}
                {x.type === 'expense' && refundable !== undefined && r(t('txn.detail.refunded'), m(x.amountMinor - refundable, x.accountId))}
                {x.type === 'expense' && refundable !== undefined && r(t('txn.detail.refundable'), m(refundable, x.accountId))}
              </Card>
              {original && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push({ pathname: '/txn/detail', params: { id: original.id } })}
                  style={{ minHeight: 56, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.surface, borderWidth: 1, borderColor: th.c.hairline, justifyContent: 'center' }}
                >
                  <T v="caption" color="inkTertiary">{t('txn.detail.original')}</T>
                  <T>{`${formatDate(original.date)} · ${m(original.type === 'adjustment' ? Math.abs(original.deltaMinor) : original.amountMinor, ownAcc(original))}`}</T>
                </Pressable>
              )}
              {(x.type === 'transfer' || x.type === 'refund') && (
                <View style={{ flexDirection: 'row', gap: th.s.ssm, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: th.c.primaryTint }}>
                  <Info size={18} color={th.c.primary} />
                  <T v="secondary" style={{ flex: 1 }}>{t(x.type === 'transfer' ? 'txn.detail.transfer_note' : 'txn.detail.refund_note')}</T>
                </View>
              )}
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              {!isEditable(x) && <T color="inkSecondary">{t('txn.detail.not_editable')}</T>}
              <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                {isEditable(x) && (
                  <View style={{ flex: 1 }}>
                    <Button kind="secondary" label={t('common.edit')} onPress={() => router.push({ pathname: '/txn/[id]', params: { id: x.id } })} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Button kind="secondary" label={t('common.delete')} onPress={() => confirmDelete({ id: x.id, version: x.version, isDebt: x.type === 'debt_repayment' }, () => router.back(), setFail)} />
                </View>
              </View>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
