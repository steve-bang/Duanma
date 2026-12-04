/**
 * Mục đích: thêm khoản nợ (dư nợ > 0, không tạo giao dịch thu chi). Loại và tiền tệ lấy từ cấu hình.
 * Quy tắc: LIA-BR-003/004/009, ghi chú tách việc "vay tiền vào tài khoản" ra như một khoản thu.
 * Phụ thuộc: logic/wealthForm, WealthService, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { codeLabel } from '@/logic/labels';
import { validateLiabilityForm, type LiabilityFormState } from '@/logic/wealthForm';
import { Button, Choice, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function LiabilityNew() {
  const router = useRouter();
  const { cfg, wealth, bump } = useRuntime();
  const [f, setF] = useState<LiabilityFormState>({ name: '', type: cfg.liabilityTypes[0] ?? '', outstandingText: '', currency: cfg.baseCurrency, rateText: '', dueText: '' });
  const [errors, setErrors] = useState<Partial<Record<'name' | 'outstanding' | 'rate' | 'due', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const set = (p: Partial<LiabilityFormState>) => setF({ ...f, ...p });
  const save = () => {
    const r = validateLiabilityForm(f, cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      wealth?.createLiability(r.input);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{t('liability.new')}</T>
      <Field label={t('liability.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
      <T v="label">{t('liability.type')}</T>
      <Choice value={f.type} onChange={(type) => set({ type })} options={cfg.liabilityTypes.map((v) => ({ value: v, label: codeLabel('liability.type', v) }))} />
      <T v="label">{t('account.currency')}</T>
      <Choice value={f.currency} onChange={(currency) => set({ currency })} options={cfg.currencies.map((c) => ({ value: c.code, label: c.code }))} />
      <Field label={t('liability.outstanding')} value={f.outstandingText} onChangeText={(v) => set({ outstandingText: v })} keyboardType="decimal-pad" error={errors.outstanding} />
      <Field label={`${t('liability.rate')} (${t('common.optional')})`} value={f.rateText} onChangeText={(v) => set({ rateText: v })} keyboardType="decimal-pad" error={errors.rate} />
      <Field label={`${t('liability.due')} (${t('common.optional')})`} value={f.dueText} onChangeText={(v) => set({ dueText: v })} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.due} />
      <T v="caption" color="inkTertiary">{t('liability.new.note')}</T>
      {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
      <Button label={t('common.save')} onPress={save} />
      <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
    </Screen>
  );
}
