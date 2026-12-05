/**
 * Mục đích: sửa / xóa mục tiêu chung (chỉ Chủ nhóm). Xóa là xóa mềm, đóng góp vẫn lưu.
 * Quy tắc: FAM-BR-010, GOAL-BR-007.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import React, { useState } from 'react';
import { ConfirmDialog } from '@/components/familyUi';
import { domainErrorKey } from '@/logic/authErrors';
import { validateGoalForm } from '@/logic/familyForm';
import { amountToText } from '@/logic/format';
import { Button, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function FamilyGoalEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cfg, family, bump } = useRuntime();
  const g = id ? family?.goalView(id) : null;
  const exp = cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;
  const [name, setName] = useState(g?.name ?? '');
  const [target, setTarget] = useState(g ? amountToText(g.targetMinor, exp) : '');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'target', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const [dlg, setDlg] = useState(false);
  if (!g || !id) return null;
  const run = (f: () => void, back = 1) => {
    try {
      f();
      bump();
      if (back === 2) router.replace('/family/goals');
      else router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  const save = () => {
    const r = validateGoalForm({ name, targetText: target }, cfg);
    setErrors(r.ok ? {} : r.errors);
    if (r.ok) run(() => family?.updateGoal(id, { name: r.name, targetMinor: r.targetMinor }));
  };
  return (
    <Screen>
      <PageHeader title={t('family.goal.edit')} onBack={() => router.back()} />
      <Field label={t('family.goal.name')} value={name} onChangeText={setName} error={errors.name} />
      <Field label={t('family.goal.target')} value={target} onChangeText={setTarget} keyboardType="decimal-pad" error={errors.target} />
      {fail && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(fail)}
        </T>
      )}
      <Button label={t('common.save')} onPress={save} />
      <Button kind="danger" label={t('family.goal.delete')} onPress={() => setDlg(true)} />
      <ConfirmDialog
        visible={dlg}
        icon={Trash2}
        danger
        title={tf('family.goal.delete_title', { name: g.name })}
        body={t('family.goal.delete_body')}
        actionLabel={t('family.goal.delete')}
        onClose={() => setDlg(false)}
        onConfirm={() => {
          setDlg(false);
          run(() => family?.archiveGoal(id), 2);
        }}
      />
    </Screen>
  );
}
