/**
 * Mục đích: Sửa giao dịch (số tiền, ngày, ghi chú, danh mục). Lưu qua LedgerService.editTxn với khóa lạc quan.
 * Quy tắc: TXN-BR (kiểm tra lại luật khi sửa), TXN-EC-018 (xung đột phiên bản → báo, không ghi đè).
 * D-62: đổi tài khoản (cùng loại tiền), hiện tài khoản của giao dịch chuyển, cảnh báo âm khi giảm khoản thu/chuyển,
 * xung đột phiên bản thì tải lại và nạp lại biểu mẫu, nút nhân bản.
 * Phụ thuộc: logic/txnEdit, useData, ui.
 */
import { DomainError } from '@pfm/domain';
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { domainErrorKey } from '@/logic/authErrors';
import {
  buildEditPatch,
  initialEditForm,
  isEditable,
  type EditErrors,
  type EditFormState,
} from '@/logic/txnEdit';
import { Button, Choice, Field, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useTxnDelete } from '@/runtime/useTxnDelete';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { categoryOption } from '@/logic/categoryStyle';

export default function EditTxn() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<EditFormState>();
  const [errors, setErrors] = useState<EditErrors>({});
  const [fail, setFail] = useState<MessageKey>();
  const confirmDelete = useTxnDelete();
  const shown =
    state.kind === 'ready' && !state.data.txns.some((x) => x.id === id)
      ? ({ kind: 'empty' } as const)
      : state;
  return (
    <Screen>
      <PageHeader title={t('txn.edit')} onBack={() => router.back()} />
      <StateView
        state={shown}
        onRetry={reload}
        empty={{ title: t('activity.empty.title'), body: t('activity.empty.body') }}
      >
        {(d) => {
          const x = d.txns.find((y) => y.id === id)!;
          const remove = () =>
            confirmDelete(
              { id: x.id, version: x.version, isDebt: x.type === 'debt_repayment' },
              () => router.back(),
              setFail,
            );
          if (!isEditable(x))
            return (
              <>
                <T color="inkSecondary">{t('txn.not_editable')}</T>
                {fail && (
                  <T v="secondary" color="error" accessibilityLiveRegion="polite">
                    {t(fail)}
                  </T>
                )}
                <Button kind="danger" label={t('common.delete')} onPress={remove} />
              </>
            );
          const f = form ?? initialEditForm(x, d.accounts, cfg);
          const set = (p: Partial<EditFormState>) => setForm({ ...f, ...p });
          const cats = d.categories.filter((c) => !c.archived && c.type === x.type);
          const nameOf = (id: string) => d.accounts.find((a) => a.id === id)?.name ?? '';
          const curAccId = x.type === 'transfer' ? x.fromAccountId : x.accountId;
          const curCurrency = d.accounts.find((a) => a.id === curAccId)?.currency;
          // Chỉ đổi sang tài khoản cùng loại tiền (số tiền lưu theo đơn vị nhỏ nhất của loại tiền đó).
          const accOpts = d.accounts
            .filter((a) => a.id === curAccId || (!a.archived && a.currency === curCurrency))
            .map((a) => ({ value: a.id, label: a.name }));
          const commit = (patch: Record<string, unknown>) => {
            try {
              if (Object.keys(patch).length > 0) ledger?.editTxn(x.id, patch, x.version);
              bump();
              router.back();
            } catch (e) {
              if (e instanceof DomainError && e.code === 'version_conflict') {
                // Dữ liệu đã đổi nơi khác: tải lại và nạp lại biểu mẫu từ bản mới nhất, không ghi đè âm thầm.
                bump();
                reload();
                setForm(undefined);
                setFail('txn.edit.conflict_reloaded');
                return;
              }
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const save = () => {
            const r = buildEditPatch(x, f, d.accounts, cfg);
            setErrors(r.ok ? {} : r.errors);
            setFail(undefined);
            if (!r.ok) return;
            // Giảm khoản thu/chuyển có thể làm tài khoản không cho âm xuống dưới 0: hỏi lại thay vì im lặng.
            if (x.type !== 'expense' && ledger?.negativeAfterEdit(x.id, r.patch).length) {
              Alert.alert(t('txn.edit.negative_title'), t('txn.edit.negative_body'), [
                { text: t('common.cancel'), style: 'cancel' },
                { text: t('txn.edit.negative_confirm'), onPress: () => commit(r.patch) },
              ]);
              return;
            }
            commit(r.patch);
          };
          const fromRule = x.recurringRuleId ? d.rules.find((r) => r.id === x.recurringRuleId) : undefined;
          return (
            <>
              {x.recurringRuleId && (
                <Pressable
                  accessibilityRole="button"
                  disabled={!fromRule}
                  onPress={() => router.push({ pathname: '/recurring/[id]', params: { id: x.recurringRuleId! } })}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
                >
                  <StatusTag tone="info" text={t('txn.from_rule')} />
                  {fromRule && <T color="primary">{fromRule.name}</T>}
                </Pressable>
              )}
              {x.type === 'transfer' ? (
                <T v="secondary" color="inkTertiary">
                  {tf('txn.edit.transfer_accounts', { from: nameOf(x.fromAccountId), to: nameOf(x.toAccountId) })}
                </T>
              ) : (
                <>
                  <T v="label">{t('txn.edit.account')}</T>
                  <Choice
                    value={f.accountId}
                    onChange={(accountId) => set({ accountId })}
                    options={accOpts}
                  />
                </>
              )}
              <Field
                label={t('txn.amount')}
                value={f.amountText}
                onChangeText={(v) => set({ amountText: v })}
                keyboardType="decimal-pad"
                error={errors.amount}
              />
              {x.type === 'transfer' && x.toAmountMinor !== undefined && (
                <Field
                  label={tf('txn.to_amount', {
                    cur: d.accounts.find((a) => a.id === x.toAccountId)?.currency ?? '',
                  })}
                  value={f.toAmountText ?? ''}
                  onChangeText={(v) => set({ toAmountText: v })}
                  keyboardType="decimal-pad"
                  error={errors.toAmount}
                />
              )}
              {x.type !== 'transfer' && (
                <>
                  <T v="label">{t('txn.category')}</T>
                  <Choice
                    value={f.categoryId}
                    onChange={(categoryId) => set({ categoryId })}
                    options={cats.map((c) => categoryOption(c, cfg))}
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
              <Button
                kind="secondary"
                label={t('txn.duplicate')}
                onPress={() => router.replace({ pathname: '/(tabs)/add', params: { from: x.id } })}
              />
              <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
              <Button kind="danger" label={t('common.delete')} onPress={remove} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
