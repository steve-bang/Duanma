/**
 * Mục đích: thêm tài sản (không phải tiền/tài khoản) — AST-03. Loại và tiền tệ lấy từ cấu hình; chip loại có biểu tượng.
 * Quy tắc: AST-BR-003/008/009 (loại tiền bị chặn, dẫn tới Tài khoản), AST-BR-005 (giá trị đầu tiên = bản ghi định giá đầu).
 * Phụ thuộc: logic/wealthForm, WealthService, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { codeLabel } from '@/logic/labels';
import { validateAssetForm, type AssetFormState } from '@/logic/wealthForm';
import { wealthTypeLook } from '@/logic/wealthVm';
import { Button, Choice, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function AssetNew() {
  const router = useRouter();
  const { cfg, wealth, bump } = useRuntime();
  const [f, setF] = useState<AssetFormState>({ name: '', type: cfg.assetTypes[0] ?? '', valueText: '', currency: cfg.baseCurrency, dateText: '' });
  const [errors, setErrors] = useState<Partial<Record<'name' | 'value' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const set = (p: Partial<AssetFormState>) => setF({ ...f, ...p });
  const save = () => {
    const r = validateAssetForm(f, cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      wealth?.createAsset(r.input);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={t('asset.new')} onBack={() => router.back()} />
      <T v="label">{t('asset.type')}</T>
      <Choice
        label={t('asset.type')}
        value={f.type}
        onChange={(type) => set({ type })}
        options={cfg.assetTypes.map((v) => ({ value: v, label: codeLabel('asset.type', v), look: wealthTypeLook('asset', v, cfg) }))}
      />
      <Field label={t('asset.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
      <T v="label">{t('account.currency')}</T>
      <Choice value={f.currency} onChange={(currency) => set({ currency })} options={cfg.currencies.map((c) => ({ value: c.code, label: c.code }))} />
      <Field label={t('asset.value')} value={f.valueText} onChangeText={(v) => set({ valueText: v })} keyboardType="decimal-pad" help={t('asset.value.help')} error={errors.value} />
      <Field label={`${t('txn.date')} (${t('common.optional')})`} value={f.dateText} onChangeText={(v) => set({ dateText: v })} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.date} />
      <T v="caption" color="inkTertiary">{t('asset.new.note')}</T>
      {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
      <Button label={t('asset.save')} onPress={save} />
    </Screen>
  );
}
