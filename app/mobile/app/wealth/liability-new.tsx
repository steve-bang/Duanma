/**
 * Mục đích: thêm khoản nợ (dư nợ > 0, không tạo giao dịch thu chi) — LIA-03. Loại và tiền tệ lấy từ cấu hình; chip loại có biểu tượng.
 * Quy tắc: LIA-BR-003/004/009, ghi chú tách việc "vay tiền vào tài khoản" ra như một khoản thu.
 * Phụ thuộc: logic/wealthForm, WealthService, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { codeLabel } from '@/logic/labels';
import { validateLiabilityForm, type LiabilityFormState } from '@/logic/wealthForm';
import { wealthTypeLook } from '@/logic/wealthVm';
import { CurrencyPicker } from '@/components/currencyPicker';
import { DateRow, TypeRow } from '@/components/formRows';
import { Button, Card, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function LiabilityNew() {
  const router = useRouter();
  const { cfg, wealth, bump } = useRuntime();
  const [f, setF] = useState<LiabilityFormState>({ name: '', type: cfg.liabilityTypes[0] ?? '', outstandingText: '', currency: cfg.baseCurrency, rateText: '', dueText: '' });
  const [errors, setErrors] = useState<Partial<Record<'name' | 'outstanding' | 'rate' | 'due' | 'fee', MessageKey>>>({});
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
      <PageHeader title={t('liability.new')} onBack={() => router.back()} />
      <Field label={t('liability.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
      <Field label={t('liability.outstanding')} value={f.outstandingText} onChangeText={(v) => set({ outstandingText: v })} keyboardType="decimal-pad" error={errors.outstanding} />
      <Field label={`${t('liability.rate')} (${t('common.optional')})`} value={f.rateText} onChangeText={(v) => set({ rateText: v })} keyboardType="decimal-pad" error={errors.rate} />
      <Field label={`${t('liability.fee')} (${t('common.optional')})`} value={f.feeText ?? ''} onChangeText={(v) => set({ feeText: v })} keyboardType="decimal-pad" help={t('liability.fee.help')} error={errors.fee} />
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <TypeRow first label={t('liability.type')} value={f.type} onChange={(type) => set({ type })} options={cfg.liabilityTypes.map((v) => ({ value: v, label: codeLabel('liability.type', v), look: wealthTypeLook('liability', v, cfg) }))} />
        <DateRow optional label={t('liability.due')} value={f.dueText} onChange={(dueText) => set({ dueText })} help={t('txn.date.help')} error={errors.due ? t(errors.due) : undefined} />
      </Card>
      <CurrencyPicker value={f.currency} onChange={(currency) => set({ currency })} />
      <T v="caption" color="inkTertiary">{t('liability.new.note')}</T>
      {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
      <Button label={t('liability.save')} onPress={save} />
    </Screen>
  );
}
