/**
 * Mục đích: tạo/sửa ngân sách (hạn mức theo tháng; phạm vi tổng hoặc nhiều danh mục chi).
 * Quy tắc: BUD-BR-002..005, BUD-BR-012 (một ngân sách tổng/tháng), BUD-BR-013 (cảnh báo trùng danh mục).
 * Phụ thuộc: logic/planForm, PlanService, useData, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { amountToText, localToday } from '@/logic/format';
import { validateBudgetForm, type BudgetFormState } from '@/logic/planForm';
import { monthLabel } from '@/logic/reportVm';
import { Button, Choice, Field, MultiChoice, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { categoryOption } from '@/logic/categoryStyle';

export default function BudgetEdit() {
  const { id, month: qMonth } = useLocalSearchParams<{ id?: string; month?: string }>();
  const router = useRouter();
  const { cfg, plan, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<BudgetFormState>();
  const [err, setErr] = useState<{ amount?: MessageKey; category?: MessageKey }>({});
  const [fail, setFail] = useState<MessageKey>();
  const month = qMonth ?? localToday(new Date()).slice(0, 7);
  return (
    <Screen>
      <PageHeader title={id ? t('budget.edit') : t('budget.new')} onBack={() => router.back()} />
      <T v="secondary" color="inkSecondary">{`${t('reports.month')}: ${monthLabel(month)}`}</T>
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const cur = id ? d.budgets.find((b) => b.id === id) : undefined;
          const exp = cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;
          const f: BudgetFormState = form ?? {
            amountText: cur ? amountToText(cur.amountMinor, exp) : '',
            total: cur ? cur.scope === 'total' : true,
            categoryIds: cur && cur.scope !== 'total' ? cur.scope : [],
          };
          const set = (p: Partial<BudgetFormState>) => setForm({ ...f, ...p });
          // Danh mục đã lưu trữ nhưng đang nằm trong phạm vi vẫn hiện (gắn nhãn) để người dùng bỏ chọn được.
          const inScope = new Set(cur && cur.scope !== 'total' ? cur.scope : []);
          const cats = d.categories.filter(
            (c) => c.type === 'expense' && (!c.archived || inScope.has(c.id)),
          );
          const save = () => {
            const r = validateBudgetForm(f, cfg);
            setErr(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              const out = plan?.saveBudget({ id, month: cur?.month ?? month, amountMinor: r.amountMinor, scope: r.scope });
              bump();
              Alert.alert(t('budget.saved'), out && out.overlaps.length > 0 ? t('budget.overlap_warn') : undefined);
              router.back();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const del = () =>
            Alert.alert(t('budget.delete_confirm'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => {
                  try {
                    plan?.deleteBudget(id!);
                    bump();
                    router.back();
                  } catch (e) {
                    setFail(domainErrorKey(e, hasKey));
                  }
                },
              },
            ]);
          return (
            <>
              <Field
                label={t('budget.amount')}
                value={f.amountText}
                onChangeText={(v) => set({ amountText: v })}
                keyboardType="decimal-pad"
                error={err.amount}
              />
              <T v="label">{t('budget.scope')}</T>
              <Choice
                value={f.total ? 'total' : 'category'}
                onChange={(v) => set({ total: v === 'total' })}
                options={[
                  { value: 'total', label: t('budget.scope.total') },
                  { value: 'category', label: t('budget.scope.category') },
                ]}
              />
              {!f.total &&
                (cats.length === 0 ? (
                  <T v="secondary" color="inkSecondary">{t('budget.no_expense_category')}</T>
                ) : (
                  <MultiChoice
                    label={t('budget.scope.category')}
                    values={f.categoryIds}
                    onChange={(categoryIds) => set({ categoryIds })}
                    options={cats.map((c) =>
                      categoryOption(
                        c,
                        cfg,
                        c.archived ? tf('budget.category_archived', { name: c.name }) : c.name,
                      ),
                    )}
                  />
                ))}
              {err.category && <T v="secondary" color="error">{t(err.category)}</T>}
              {fail && (
                <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>
              )}
              <Button label={t('common.save')} onPress={save} />
              <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
              {id && <Button kind="danger" label={t('common.delete')} onPress={del} />}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
