/**
 * Mục đích: bảng đáy "Xác nhận giao dịch đến hạn" (REC-04) — số tiền, tài khoản, số dư sau khi ghi; Ghi / Sửa số tiền lần này / Bỏ qua lần này.
 * Quy tắc: REC-BR-003/005 (hỏi trước khi ghi; sửa số tiền chỉ cho lần này, quy tắc giữ nguyên).
 * Phụ thuộc: logic/recurringForm.balanceAfter, BottomSheet, format.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { splitDebtPayment, type Account, type Occurrence, type RecurringRule } from '@pfm/domain';
import { moneyKind } from '@/logic/recurringVm';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { BottomSheet } from '@/components/sheet';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney, parseAmountText } from '@/logic/format';
import { freqText } from '@/logic/recurringLabel';
import { balanceAfter } from '@/logic/recurringForm';
import { amountError } from '@/logic/txnForm';
import { Button, Card, Field, MoneyText, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export function RecurringConfirmSheet({
  occurrence,
  rule,
  account,
  balanceMinor,
  onClose,
  onDone,
}: {
  occurrence: Occurrence | null;
  rule?: RecurringRule;
  account?: Account;
  balanceMinor: number;
  onClose: () => void;
  /** Gọi sau khi ghi hoặc bỏ qua thành công (để làm mới dữ liệu). */
  onDone: () => void;
}) {
  const th = useTheme();
  const { cfg, recurring } = useRuntime();
  const { state } = useData();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState<MessageKey>();
  useEffect(() => {
    setEditing(false);
    setText('');
    setErr(undefined);
  }, [occurrence?.ruleId, occurrence?.dueDate]);
  if (!occurrence) return null;
  const s = occurrence.snapshot;
  const cur = account?.currency ?? cfg.baseCurrency;
  const exp = cfg.currencies.find((c) => c.code === cur)?.exponent ?? 0;
  const m = (v: number) => formatMoney(v, cur, cfg);
  const record = () => {
    let override: number | undefined;
    if (editing && text.trim()) {
      const p = parseAmountText(text, exp, cfg.txn.amountSuffixes);
      const bad = amountError(p, cfg.maxAmountMinor);
      if (bad || !p.ok) return setErr(bad ?? 'error.amount_format');
      override = p.minor;
    }
    try {
      recurring?.confirm(occurrence.ruleId, occurrence.dueDate, override);
      onDone();
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
    }
  };
  const shown = editing && text.trim() ? (() => { const p = parseAmountText(text, exp, cfg.txn.amountSuffixes); return p.ok ? p.minor : s.amountMinor; })() : s.amountMinor;
  const debt = s.kind === 'debt' && state.kind === 'ready' ? state.data.liabilities.find((l) => l.id === s.liabilityId) : undefined;
  const split = debt ? splitDebtPayment(debt.outstandingMinor, debt.annualRatePct, shown) : undefined;
  const row = (label: string, node: React.ReactNode, first = false) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: th.s.smd, borderTopWidth: first ? 0 : 1, borderTopColor: th.c.hairline }}>
      <T color="inkSecondary">{label}</T>
      {node}
    </View>
  );
  return (
    <BottomSheet visible onClose={onClose} title={t('recurring.confirm.title')}>
      <View style={{ gap: 2 }}>
        <T style={{ fontWeight: '600' }}>{s.name}</T>
        <T v="caption" color="inkSecondary">
          {tf('recurring.confirm.rule_line', { freq: rule ? freqText(rule, { t, tf }).toLowerCase() : '', date: formatDate(occurrence.dueDate) })}
        </T>
      </View>
      <Card style={{ padding: 0 }}>
        {row(t('recurring.confirm.amount_row'), <MoneyText kind={moneyKind(s.kind)} text={`${s.kind === 'income' ? '+' : '−'}${m(shown)}`} />, true)}
        {row(t('recurring.confirm.account_row'), <T>{account?.name ?? ''}</T>)}
        {s.kind === 'debt' && split && row(t('recurring.debt.split_row'), <T>{tf('recurring.debt.split', { principal: m(split.principalMinor), interest: m(split.interestMinor) })}</T>)}
        {row(t('recurring.confirm.balance_after'), <MoneyText kind={balanceAfter(balanceMinor, moneyKind(s.kind), shown) < 0 ? 'expense' : 'neutral'} text={m(balanceAfter(balanceMinor, moneyKind(s.kind), shown))} />)}
      </Card>
      {editing && <Field label={t('recurring.confirm.amount')} value={text} onChangeText={(v) => { setText(v); setErr(undefined); }} keyboardType="decimal-pad" />}
      {err && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(err)}</T>}
      <Button label={editing ? t('recurring.confirm.apply_amount') : t('recurring.confirm.record')} onPress={record} />
      {!editing && <Button kind="secondary" label={t('recurring.confirm.edit_amount')} onPress={() => setEditing(true)} />}
      {editing && <Button kind="secondary" label={t('recurring.confirm.back')} onPress={() => { setEditing(false); setText(''); setErr(undefined); }} />}
      <Button
        kind="secondary"
        label={t('recurring.confirm.skip_this')}
        onPress={() => {
          recurring?.skip(occurrence.ruleId, occurrence.dueDate);
          onDone();
        }}
      />
    </BottomSheet>
  );
}
