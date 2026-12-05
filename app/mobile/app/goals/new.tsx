/**
 * Mục đích: tạo hoặc sửa (?id=) mục tiêu (tên, số tiền mục tiêu, số đã có khi tạo, hạn tùy chọn DD/MM/YYYY).
 * Sửa không đổi số đã có và lịch sử đóng góp; đổi số tiền mục tiêu thì trạng thái tự cập nhật (D-64).
 * Quy tắc: GOAL-BR-003..005; mốc mặc định lấy từ cấu hình; tiền tệ gốc từ cấu hình.
 * Phụ thuộc: logic/planForm, PlanService, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { amountToText, formatDate } from '@/logic/format';
import { validateGoalForm, type GoalFormState } from '@/logic/planForm';
import { DateRow } from '@/components/formRows';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function NewGoal() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { cfg, plan, repos, bump } = useRuntime();
  const exp = cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;
  const [f, setF] = useState<GoalFormState>(() => {
    const cur = id ? repos?.listGoals().find((g) => g.id === id) : undefined;
    return {
      name: cur?.name ?? '',
      targetText: cur ? amountToText(cur.targetMinor, exp) : '',
      currentText: '',
      dateText: cur?.targetDate ? formatDate(cur.targetDate) : '',
    };
  });
  const [errors, setErrors] = useState<Partial<Record<'name' | 'target' | 'current' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const set = (p: Partial<GoalFormState>) => setF({ ...f, ...p });
  const save = () => {
    // Khi sửa, số đã có không nhập lại: dùng 0 để qua kiểm tra, không đưa vào bản vá.
    const r = validateGoalForm(id ? { ...f, currentText: '' } : f, cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      if (id)
        plan?.editGoal(id, {
          name: r.input.name,
          targetMinor: r.input.targetMinor,
          targetDate: r.input.targetDate ?? null,
        });
      else plan?.createGoal(r.input);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {id ? t('goal.edit') : t('goal.new')}
      </T>
      {id && (
        <T v="secondary" color="inkSecondary">
          {t('goal.edit.note')}
        </T>
      )}
      <Field label={t('goal.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
      <Field label={t('goal.target')} value={f.targetText} onChangeText={(v) => set({ targetText: v })} keyboardType="decimal-pad" error={errors.target} />
      {!id && (
        <Field label={`${t('goal.current')} (${t('common.optional')})`} value={f.currentText} onChangeText={(v) => set({ currentText: v })} keyboardType="decimal-pad" error={errors.current} />
      )}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <DateRow first optional label={t('goal.date')} value={f.dateText} onChange={(dateText) => set({ dateText })} help={t('txn.date.help')} error={errors.date ? t(errors.date) : undefined} />
      </Card>
      {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
      <Button label={t('common.save')} onPress={save} />
      <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
    </Screen>
  );
}
