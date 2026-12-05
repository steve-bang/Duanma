/**
 * Mục đích: sửa khoản nợ (LIA-04) — tên, loại, lãi suất, ngày đến hạn; dư nợ đổi bằng "Cập nhật dư nợ" để có lý do và lịch sử.
 * Quy tắc: LIA-BR-002..006, LIA-BR-011 (dư nợ chỉ đổi qua cập nhật/trả nợ).
 * Phụ thuộc: logic/wealthForm, WealthService.editLiability, useData, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate } from '@/logic/format';
import { codeLabel } from '@/logic/labels';
import { validateLiabilityEdit, type LiabilityEditState } from '@/logic/wealthForm';
import { wealthTypeLook } from '@/logic/wealthVm';
import { Button, Choice, Field, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function LiabilityEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cfg, wealth, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<LiabilityEditState>();
  const [errors, setErrors] = useState<Partial<Record<'name' | 'rate' | 'due', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const shown = state.kind === 'ready' && !state.data.liabilities.some((l) => l.id === id) ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <PageHeader title={t('liability.edit')} onBack={() => router.back()} />
      <StateView state={shown} onRetry={reload} empty={{ title: t('liability.empty'), body: '' }}>
        {(d) => {
          const l = d.liabilities.find((x) => x.id === id)!;
          const f: LiabilityEditState = form ?? {
            name: l.name,
            type: l.type,
            rateText: l.annualRatePct === undefined ? '' : String(l.annualRatePct).replace('.', ','),
            dueText: l.dueDate ? formatDate(l.dueDate) : '',
          };
          const set = (p: Partial<LiabilityEditState>) => setForm({ ...f, ...p });
          const save = () => {
            const r = validateLiabilityEdit(f);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              wealth?.editLiability(l.id, r.patch);
              bump();
              router.back();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          return (
            <>
              <T v="label">{t('liability.type')}</T>
              <Choice
                label={t('liability.type')}
                value={f.type}
                onChange={(type) => set({ type })}
                options={cfg.liabilityTypes.map((v) => ({ value: v, label: codeLabel('liability.type', v), look: wealthTypeLook('liability', v, cfg) }))}
              />
              <Field label={t('liability.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
              <Field label={`${t('liability.rate')} (${t('common.optional')})`} value={f.rateText} onChangeText={(v) => set({ rateText: v })} keyboardType="decimal-pad" error={errors.rate} />
              <Field label={`${t('liability.due')} (${t('common.optional')})`} value={f.dueText} onChangeText={(v) => set({ dueText: v })} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.due} />
              <T v="caption" color="inkTertiary">{t('liability.edit.hint')}</T>
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              <Button label={t('common.save')} onPress={save} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
