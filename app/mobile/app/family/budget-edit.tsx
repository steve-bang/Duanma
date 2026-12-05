/**
 * Mục đích: đặt / sửa ngân sách gia đình — hạn mức tổng hằng tháng và hạn mức theo danh mục (tùy chọn). Chỉ Chủ nhóm.
 * Quy tắc: FAM-BR-010; tổng hạn mức danh mục không vượt hạn mức tổng. Phụ thuộc: logic/familyForm, FamilyService.setBudget.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { validateBudgetEdit } from '@/logic/familyForm';
import { amountToText, localToday } from '@/logic/format';
import { Button, Field, PageHeader, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function FamilyBudgetEdit() {
  const router = useRouter();
  const { cfg, family, bump } = useRuntime();
  const cur = family?.budget(localToday(new Date()).slice(0, 7));
  const exp = cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;
  const names = [...new Set([...(family?.budgetCategoryNames() ?? []), ...(cur?.byCategory.filter((c) => c.limitMinor !== undefined).map((c) => c.name) ?? [])])];
  const [total, setTotal] = useState(cur?.limitMinor ? amountToText(cur.limitMinor, exp) : '');
  const [cats, setCats] = useState<Record<string, string>>(() =>
    Object.fromEntries((cur?.byCategory ?? []).filter((c) => c.limitMinor !== undefined).map((c) => [c.name, amountToText(c.limitMinor!, exp)])),
  );
  const [errs, setErrs] = useState<{ total?: MessageKey; cats: Record<string, MessageKey>; sum?: MessageKey }>({ cats: {} });
  const [fail, setFail] = useState<MessageKey>();
  const save = () => {
    const r = validateBudgetEdit({ totalText: total, cats }, cfg);
    if (!r.ok) return setErrs({ total: r.total, cats: r.cats, sum: r.sum });
    setErrs({ cats: {} });
    try {
      family?.setBudget(r.totalMinor, r.categories);
      bump();
      router.back();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader title={t('family.budget.title')} onBack={() => router.back()} />
      <Field label={t('family.budget.amount')} value={total} onChangeText={setTotal} keyboardType="decimal-pad" error={errs.total} />
      {names.length > 0 && (
        <>
          <T v="sectionTitle" accessibilityRole="header">
            {t('family.budget.cat_title')}
          </T>
          <T v="caption" color="inkTertiary">
            {t('family.budget.cat_hint')}
          </T>
          {names.map((n) => (
            <Field key={n} label={n} value={cats[n] ?? ''} onChangeText={(v) => setCats({ ...cats, [n]: v })} keyboardType="decimal-pad" error={errs.cats[n]} />
          ))}
        </>
      )}
      {errs.sum && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(errs.sum)}
        </T>
      )}
      {fail && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(fail)}
        </T>
      )}
      <T v="caption" color="inkTertiary">
        {t('family.budget.owner_note')}
      </T>
      <Button label={t('family.budget.save')} onPress={save} />
    </Screen>
  );
}
