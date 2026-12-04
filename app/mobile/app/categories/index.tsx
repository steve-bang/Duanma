/**
 * Mục đích: quản lý danh mục thu/chi — tạo, đổi tên, lưu trữ/khôi phục (không xóa cứng; lịch sử giữ nguyên).
 * Quy tắc: CAT-BR-006 (danh mục mặc định không sửa), tên không trùng trong cùng loại.
 * Phụ thuộc: useData, LedgerService, ui.
 */
import { hasKey, t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { readyOrEmpty } from '@/logic/screenState';
import { Button, Card, Choice, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Categories() {
  const router = useRouter();
  const { ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState<string>();
  /** Chạy một thao tác dịch vụ và hiện lỗi nghiệp vụ nếu có. */
  const run = (f: () => void) => {
    try {
      f();
      setErr(undefined);
      bump();
      return true;
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
      return false;
    }
  };
  const shown =
    state.kind === 'ready'
      ? readyOrEmpty(state.data, state.data.categories.filter((c) => c.type === type).length === 0)
      : state;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('category.list')}
      </T>
      <Choice
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: t('category.type.expense') },
          { value: 'income', label: t('category.type.income') },
        ]}
      />
      <Field label={t('category.name')} value={name} onChangeText={setName} error={err} />
      <Button
        label={editing ? t('category.rename') : t('category.new')}
        onPress={() => {
          const ok = run(() =>
            editing
              ? ledger?.editCategory(editing, { name })
              : ledger?.createCategory({ name, type }),
          );
          if (ok) {
            setName('');
            setEditing(null);
          }
        }}
      />
      <StateView state={shown} onRetry={reload} empty={{ title: t('category.empty'), body: '' }}>
        {(d) => (
          <>
            {d.categories
              .filter((c) => c.type === type)
              .map((c) => (
                <Card key={c.id} style={{ gap: 8, opacity: c.archived ? 0.6 : 1 }}>
                  <T>{c.name}</T>
                  {c.isDefault ? (
                    <T v="caption" color="inkTertiary">
                      {t('category.default_hint')}
                    </T>
                  ) : (
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Button
                        kind="secondary"
                        label={t('common.edit')}
                        onPress={() => {
                          setEditing(c.id);
                          setName(c.name);
                        }}
                      />
                      <Button
                        kind="secondary"
                        label={c.archived ? t('common.restore') : t('common.archive')}
                        onPress={() => run(() => ledger?.editCategory(c.id, { archived: !c.archived }))}
                      />
                    </View>
                  )}
                </Card>
              ))}
          </>
        )}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
