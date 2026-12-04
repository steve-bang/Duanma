/**
 * Mục đích: tạo mục tiêu (tên, số tiền mục tiêu, số đã có, hạn tùy chọn DD/MM/YYYY).
 * Quy tắc: GOAL-BR-003..005; mốc mặc định lấy từ cấu hình; tiền tệ gốc từ cấu hình.
 * Phụ thuộc: logic/planForm, PlanService, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { validateGoalForm, type GoalFormState } from '@/logic/planForm';
import { Button, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function NewGoal() {
  const router = useRouter();
  const { cfg, plan, bump } = useRuntime();
  const [f, setF] = useState<GoalFormState>({ name: '', targetText: '', currentText: '', dateText: '' });
  const [errors, setErrors] = useState<Partial<Record<'name' | 'target' | 'current' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const set = (p: Partial<GoalFormState>) => setF({ ...f, ...p });
  const save = () => {
    const r = validateGoalForm(f, cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      plan?.createGoal(r.input);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('goal.new')}
      </T>
      <Field label={t('goal.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
      <Field label={t('goal.target')} value={f.targetText} onChangeText={(v) => set({ targetText: v })} keyboardType="decimal-pad" error={errors.target} />
      <Field label={`${t('goal.current')} (${t('common.optional')})`} value={f.currentText} onChangeText={(v) => set({ currentText: v })} keyboardType="decimal-pad" error={errors.current} />
      <Field
        label={`${t('goal.date')} (${t('common.optional')})`}
        value={f.dateText}
        onChangeText={(v) => set({ dateText: v })}
        keyboardType="numbers-and-punctuation"
        help={t('txn.date.help')}
        error={errors.date}
      />
      {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
      <Button label={t('common.save')} onPress={save} />
      <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
    </Screen>
  );
}
