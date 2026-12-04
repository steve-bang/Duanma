/**
 * Mục đích: Sửa giao dịch (số tiền, ngày, ghi chú, danh mục). Lưu qua LedgerService.editTxn với khóa lạc quan.
 * Quy tắc: TXN-BR (kiểm tra lại luật khi sửa), TXN-EC-018 (xung đột phiên bản → báo, không ghi đè).
 * Phụ thuộc: logic/txnEdit, useData, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import {
  buildEditPatch,
  initialEditForm,
  isEditable,
  type EditErrors,
  type EditFormState,
} from '@/logic/txnEdit';
import { Button, Choice, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function EditTxn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<EditFormState>();
  const [errors, setErrors] = useState<EditErrors>({});
  const [fail, setFail] = useState<MessageKey>();
  const shown =
    state.kind === 'ready' && !state.data.txns.some((x) => x.id === id)
      ? ({ kind: 'empty' } as const)
      : state;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('txn.edit')}
      </T>
      <StateView
        state={shown}
        onRetry={reload}
        empty={{ title: t('activity.empty.title'), body: t('activity.empty.body') }}
      >
        {(d) => {
          const x = d.txns.find((y) => y.id === id)!;
          if (!isEditable(x)) return <T color="inkSecondary">{t('txn.not_editable')}</T>;
          const f = form ?? initialEditForm(x, d.accounts, cfg);
          const set = (p: Partial<EditFormState>) => setForm({ ...f, ...p });
          const cats = d.categories.filter((c) => !c.archived && c.type === x.type);
          const save = () => {
            const r = buildEditPatch(x, f, d.accounts, cfg);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              if (Object.keys(r.patch).length > 0) ledger?.editTxn(x.id, r.patch, x.version);
              bump();
              Alert.alert(t('txn.edit.saved'));
              router.back();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          return (
            <>
              <T v="secondary" color="inkTertiary">
                {t('txn.edit.account_fixed')}
              </T>
              <Field
                label={t('txn.amount')}
                value={f.amountText}
                onChangeText={(v) => set({ amountText: v })}
                keyboardType="decimal-pad"
                error={errors.amount}
              />
              {x.type !== 'transfer' && (
                <>
                  <T v="label">{t('txn.category')}</T>
                  <Choice
                    value={f.categoryId}
                    onChange={(categoryId) => set({ categoryId })}
                    options={cats.map((c) => ({ value: c.id, label: c.name }))}
                    label={t('txn.pick_category')}
                  />
                  {errors.category && (
                    <T v="secondary" color="error">
                      {t(errors.category)}
                    </T>
                  )}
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
              <Button label={t('common.save')} onPress={save} />
              <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
