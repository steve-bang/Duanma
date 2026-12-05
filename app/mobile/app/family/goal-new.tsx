/**
 * Mục đích: thêm mục tiêu chung (chỉ Chủ nhóm). Quy tắc: FAM-BR-010. Phụ thuộc: logic/familyForm, FamilyService.createGoal.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { validateGoalForm } from '@/logic/familyForm';
import { Button, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function FamilyGoalNew() {
  const router = useRouter();
  const { cfg, family, bump } = useRuntime();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'target', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const save = () => {
    const r = validateGoalForm({ name, targetText: target }, cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      family?.createGoal(r.name, r.targetMinor);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={t('family.goal.new')} onBack={() => router.back()} />
      <Field label={t('family.goal.name')} value={name} onChangeText={setName} error={errors.name} />
      <Field label={t('family.goal.target')} value={target} onChangeText={setTarget} keyboardType="decimal-pad" error={errors.target} />
      <T v="caption" color="inkTertiary">
        {t('family.goal.note')}
      </T>
      {fail && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(fail)}
        </T>
      )}
      <Button label={t('family.goal.save')} onPress={save} />
    </Screen>
  );
}
