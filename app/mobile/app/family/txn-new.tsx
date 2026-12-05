/**
 * Mục đích: ghi khoản chi/thu vào tài khoản chung của người khác (hoặc của mình) — thành viên có quyền tạo giao dịch.
 * Quy tắc: FAM-BR-004/006 (giao dịch thuộc chủ tài khoản, ghi rõ người ghi); danh mục lấy từ chủ tài khoản; Chỉ xem không ghi được.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { validateSharedTxn } from '@/logic/familyForm';
import { localToday } from '@/logic/format';
import { Button, Choice, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function FamilyTxnNew() {
  const { accountId } = useLocalSearchParams<{ accountId: string }>();
  const router = useRouter();
  const { cfg, family, bump } = useRuntime();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [cat, setCat] = useState<string | undefined>();
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'amount' | 'category' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const acc = (family?.sharedOverview() ?? []).find((a) => a.accountId === accountId);
  if (!acc || !accountId) return null;
  const cats = (family?.sharedCategories(accountId) ?? []).filter((c) => c.type === type);
  const exp = cfg.currencies.find((c) => c.code === acc.currency)?.exponent ?? 0;
  const save = () => {
    const r = validateSharedTxn({ type, amountText: amount, categoryId: cat, dateText: date, note }, exp, localToday(new Date()), cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      family?.addSharedTxn(accountId, r.input);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={t('family.txn.new')} onBack={() => router.back()} />
      <T color="inkSecondary">{tf('family.txn.in', { account: acc.name, owner: acc.ownerName })}</T>
      <Choice
        value={type}
        onChange={(v) => {
          setType(v);
          setCat(undefined);
        }}
        options={[
          { value: 'expense', label: t('txn.type.expense') },
          { value: 'income', label: t('txn.type.income') },
        ]}
      />
      <Field label={t('txn.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={errors.amount} />
      <T v="label">{t('family.txn.category')}</T>
      <Choice value={cat ?? ''} onChange={setCat} options={cats.map((c) => ({ value: c.id, label: c.name }))} />
      {errors.category && (
        <T v="secondary" color="error">
          {t(errors.category)}
        </T>
      )}
      <Field label={`${t('txn.date')} (${t('common.optional')})`} value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.date} />
      <Field label={`${t('txn.note')} (${t('common.optional')})`} value={note} onChangeText={setNote} />
      {fail && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(fail)}
        </T>
      )}
      <Button label={t('family.txn.save')} onPress={save} />
    </Screen>
  );
}
