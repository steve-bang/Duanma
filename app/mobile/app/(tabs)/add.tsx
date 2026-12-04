/**
 * Mục đích: Thêm giao dịch (chi, thu, chuyển + phí). Kiểm tra bằng validateTxnForm, lưu qua LedgerService.
 * Quy tắc: TXN-BR-002..014, chống ghi trùng bằng idempotencyKey sinh một lần mỗi lần mở biểu mẫu.
 * Phụ thuộc: useData, logic/txnForm, ui.
 */
import { t, hasKey, type MessageKey } from '@pfm/i18n';
import { uuidv7 } from '@pfm/domain';
import { useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import {
  refundCandidates,
  validateTxnForm,
  type FormErrors, type TxnFormState, type TxnKind } from '@/logic/txnForm';
import { Button, Choice, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

const fresh = (): TxnFormState => ({
  kind: 'expense',
  amountText: '',
  dateText: formatDate(localToday(new Date())),
  note: '',
  feeText: '',
  idempotencyKey: uuidv7(Date.now(), (n) => Crypto.getRandomBytes(n)),
});

export default function AddTxn() {
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const router = useRouter();
  const [f, setF] = useState<TxnFormState>(fresh);
  const [errors, setErrors] = useState<FormErrors>({});
  const [newCat, setNewCat] = useState('');
  const [fail, setFail] = useState<MessageKey>();
  const set = (p: Partial<TxnFormState>) => setF((x) => ({ ...x, ...p }));

  const save = (feeCat?: string) => {
    if (state.kind !== 'ready' || !ledger) return;
    const d = state.data;
    try {
      let categoryId = f.categoryId;
      // Chưa có danh mục (D-10: không tạo sẵn): tạo theo tên người dùng nhập.
      if (f.kind !== 'transfer' && !f.refundOfId && !categoryId && newCat.trim())
        categoryId = ledger.createCategory({
          name: newCat,
          type: f.kind === 'refund' ? 'expense' : f.kind,
        }).id;
      const r = validateTxnForm(
        { ...f, categoryId },
        d.accounts.filter((a) => !a.archived),
        cfg,
        feeCat,
      );
      setErrors(r.ok ? {} : r.errors);
      if (!r.ok) return;
      ledger.createTxn(r.input as never, r.fee);
      bump();
      setF(fresh());
      setNewCat('');
      setFail(undefined);
      Alert.alert(t('txn.saved'));
      router.push('/(tabs)/activity');
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };

  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('txn.add')}
      </T>
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const accounts = d.accounts.filter((a) => !a.archived);
          const cats = d.categories.filter(
            (c) => !c.archived && c.type === (f.kind === 'refund' ? 'expense' : f.kind),
          );
          const cands = f.kind === 'refund' ? refundCandidates(d.txns) : [];
          const feeCat = d.categories.find((c) => !c.archived && c.type === 'expense')?.id;
          const accOpts = accounts.map((a) => ({ value: a.id, label: a.name }));
          return (
            <>
              <Choice<TxnKind>
                value={f.kind}
                onChange={(kind) => set({ kind, categoryId: undefined, refundOfId: undefined })}
                options={[
                  { value: 'expense', label: t('txn.type.expense') },
                  { value: 'income', label: t('txn.type.income') },
                  { value: 'transfer', label: t('txn.type.transfer') },
                  { value: 'refund', label: t('txn.type.refund') },
                ]}
              />
              <Field
                label={t('txn.amount')}
                value={f.amountText}
                onChangeText={(v) => set({ amountText: v })}
                keyboardType="decimal-pad"
                error={errors.amount}
              />
              <T v="label">{f.kind === 'transfer' ? t('txn.from') : t('txn.account')}</T>
              <Choice
                value={f.accountId}
                onChange={(accountId) => set({ accountId })}
                options={accOpts}
                label={t('txn.pick_account')}
              />
              {errors.account && (
                <T v="secondary" color="error">
                  {t(errors.account)}
                </T>
              )}
              {f.kind === 'refund' && cands.length > 0 && (
                <>
                  <T v="label">{t('txn.refund_of')}</T>
                  <Choice
                    value={f.refundOfId ?? 'none'}
                    onChange={(v) => {
                      const c = cands.find((x) => x.id === v);
                      set({ refundOfId: c?.id, accountId: c?.accountId ?? f.accountId });
                    }}
                    options={[
                      { value: 'none', label: t('txn.refund_of.none') },
                      ...cands.map((c) => {
                        const orig = d.txns.find((x) => x.id === c.id);
                        const cat = d.categories.find(
                          (k) => orig && 'categoryId' in orig && k.id === orig.categoryId,
                        );
                        const a = d.accounts.find((x) => x.id === c.accountId);
                        return {
                          value: c.id,
                          label: `${formatDate(c.date)} · ${cat?.name ?? ''} · ${formatMoney(c.remainingMinor, a?.currency ?? cfg.baseCurrency, cfg)} ${t('txn.refund_remaining')}`,
                        };
                      }),
                    ]}
                  />
                </>
              )}
              {f.kind === 'transfer' ? (
                <>
                  <T v="label">{t('txn.to')}</T>
                  <Choice
                    value={f.toAccountId}
                    onChange={(toAccountId) => set({ toAccountId })}
                    options={accOpts}
                  />
                  {errors.toAccount && (
                    <T v="secondary" color="error">
                      {t(errors.toAccount)}
                    </T>
                  )}
                  <Field
                    label={`${t('txn.fee')} (${t('common.optional')})`}
                    value={f.feeText}
                    onChangeText={(v) => set({ feeText: v })}
                    keyboardType="decimal-pad"
                    error={errors.fee}
                  />
                </>
              ) : f.kind === 'refund' && f.refundOfId ? null : (
                <>
                  <T v="label">{t('txn.category')}</T>
                  {cats.length > 0 && (
                    <Choice
                      value={f.categoryId}
                      onChange={(categoryId) => set({ categoryId })}
                      options={cats.map((c) => ({ value: c.id, label: c.name }))}
                      label={t('txn.pick_category')}
                    />
                  )}
                  <Field
                    label={t('txn.new_category')}
                    value={newCat}
                    onChangeText={(v) => {
                      setNewCat(v);
                      if (v) set({ categoryId: undefined });
                    }}
                    error={errors.category}
                  />
                </>
              )}
              <Field
                label={t('txn.date')}
                value={f.dateText}
                onChangeText={(v) => set({ dateText: v })}
                help={t('txn.date.help')}
                keyboardType="numbers-and-punctuation"
                error={errors.date}
              />
              <Field
                label={`${t('txn.note')} (${t('common.optional')})`}
                value={f.note}
                onChangeText={(v) => set({ note: v })}
              />
              {fail && (
                <T v="secondary" color="error" accessibilityLiveRegion="polite">
                  {t(fail)}
                </T>
              )}
              <Button label={t('common.save')} onPress={() => save(feeCat)} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
