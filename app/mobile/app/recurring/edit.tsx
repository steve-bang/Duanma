/**
 * Mục đích: tạo/sửa quy tắc định kỳ (chi hoặc thu). Số tiền theo tiền tệ tài khoản; mặc định bắt đầu hôm nay.
 * Quy tắc: REC-BR-001/002/005/009, ngày DD/MM/YYYY; sửa chỉ áp dụng cho các lần sau.
 * Phụ thuộc: logic/recurringVm, RecurringService, useData, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { amountToText, formatDate, localToday, parseDateInput } from '@/logic/format';
import { codeLabel } from '@/logic/labels';
import { validateRuleForm, type RuleFormState } from '@/logic/recurringVm';
import { Button, Choice, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { categoryOption } from '@/logic/categoryStyle';

const FREQ = ['day', 'week', 'month', 'year'] as const;

export default function RecurringEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { cfg, recurring, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<RuleFormState>();
  const [errors, setErrors] = useState<Partial<Record<'name' | 'amount' | 'account' | 'category' | 'interval' | 'start' | 'end', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const today = localToday(new Date());
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{id ? t('recurring.edit') : t('recurring.new')}</T>
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const cur = id ? d.rules.find((r) => r.id === id) : undefined;
          const exp = cfg.currencies.find((c) => c.code === d.accounts.find((a) => a.id === cur?.accountId)?.currency)?.exponent ?? 0;
          const f: RuleFormState = form ?? {
            name: cur?.name ?? '', kind: cur?.kind ?? 'expense',
            amountText: cur ? amountToText(cur.amountMinor, exp) : '',
            accountId: cur?.accountId, categoryId: cur?.categoryId, frequency: cur?.frequency ?? 'month',
            intervalText: String(cur?.interval ?? 1), startText: formatDate(cur?.startDate ?? today),
            endText: cur?.endDate ? formatDate(cur.endDate) : '', mode: cur?.mode ?? 'ask',
          };
          const set = (p: Partial<RuleFormState>) => setForm({ ...f, ...p });
          const accounts = d.accounts.filter((a) => !a.archived);
          const cats = d.categories.filter((c) => !c.archived && c.type === f.kind);
          const save = () => {
            const r = validateRuleForm(f, d.accounts, d.categories, cfg);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              if (id) recurring?.updateRule(id, r.input);
              else recurring?.createRule(r.input);
              bump();
              router.back();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const startIso = parseDateInput(f.startText) ?? '';
          return (
            <>
              <Field label={t('recurring.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
              <T v="label">{t('recurring.kind')}</T>
              <Choice value={f.kind} onChange={(kind) => set({ kind, categoryId: undefined })} options={[{ value: 'expense', label: t('txn.type.expense') }, { value: 'income', label: t('txn.type.income') }]} />
              <T v="label">{t('recurring.account')}</T>
              <Choice value={f.accountId} onChange={(accountId) => set({ accountId })} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
              {errors.account && <T v="secondary" color="error">{t(errors.account)}</T>}
              <Field label={t('recurring.amount')} value={f.amountText} onChangeText={(v) => set({ amountText: v })} keyboardType="decimal-pad" error={errors.amount} />
              <T v="label">{t('recurring.category')}</T>
              {cats.length === 0 ? (
                <T v="secondary" color="inkSecondary">{t('recurring.no_category')}</T>
              ) : (
                <Choice value={f.categoryId} onChange={(categoryId) => set({ categoryId })} options={cats.map((c) => categoryOption(c, cfg))} />
              )}
              {errors.category && <T v="secondary" color="error">{t(errors.category)}</T>}
              <T v="label">{t('recurring.frequency')}</T>
              <Choice value={f.frequency} onChange={(frequency) => set({ frequency })} options={FREQ.map((v) => ({ value: v, label: codeLabel('frequency', v) }))} />
              <Field label={t('recurring.interval')} value={f.intervalText} onChangeText={(v) => set({ intervalText: v })} keyboardType="number-pad" error={errors.interval} />
              <Field label={t('recurring.start')} value={f.startText} onChangeText={(v) => set({ startText: v })} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.start} />
              {startIso && startIso < today && !id && <T v="secondary" color="warning">{t('recurring.past_start_warn')}</T>}
              <Field label={`${t('recurring.end_date')} (${t('common.optional')})`} value={f.endText} onChangeText={(v) => set({ endText: v })} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.end} />
              <T v="label">{t('recurring.mode')}</T>
              <Choice value={f.mode} onChange={(mode) => set({ mode })} options={[{ value: 'ask', label: t('recurring.mode.ask') }, { value: 'auto', label: t('recurring.mode.auto') }]} />
              {id && <T v="caption" color="inkTertiary">{t('recurring.edit.note')}</T>}
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              <Button label={t('common.save')} onPress={save} />
              <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
