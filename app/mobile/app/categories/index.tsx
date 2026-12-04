/**
 * Mục đích: quản lý danh mục thu/chi — tạo, đổi tên, lưu trữ/khôi phục (không xóa cứng; lịch sử giữ nguyên).
 * Quy tắc: CAT-BR-006 (danh mục mặc định không sửa), tên không trùng trong cùng loại.
 * Phụ thuộc: useData, LedgerService, ui.
 */
import { hasKey, t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { readyOrEmpty } from '@/logic/screenState';
import { Button, Card, Choice, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Categories() {
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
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
        onChange={(v) => {
          setType(v);
          setEditing(null);
          setName('');
        }}
        options={[
          { value: 'expense', label: t('category.type.expense') },
          { value: 'income', label: t('category.type.income') },
        ]}
      />
      <Field
        label={t('category.name')}
        value={name}
        onChangeText={setName}
        maxLength={cfg.nameMaxLength}
        error={err}
      />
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
      {editing && (
        <Button
          kind="secondary"
          label={t('category.cancel_edit')}
          onPress={() => {
            setEditing(null);
            setName('');
            setErr(undefined);
          }}
        />
      )}
      <StateView state={shown} onRetry={reload} empty={{ title: t('category.empty'), body: '' }}>
        {(d) => (
          <>
            {d.categories
              .filter((c) => c.type === type)
              .map((c) => (
                <Card key={c.id} style={{ gap: 8, opacity: c.archived ? 0.6 : 1 }}>
                  <T>{c.name}</T>
                  {c.isDefault && (
                    <T v="caption" color="inkTertiary">
                      {t('category.default_hint')}
                    </T>
                  )}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {!c.isDefault && (
                      <Button
                        kind="secondary"
                        label={t('common.edit')}
                        onPress={() => {
                          setEditing(c.id);
                          setName(c.name);
                        }}
                      />
                    )}
                    <Button
                      kind="secondary"
                      label={c.archived ? t('common.restore') : t('common.archive')}
                      onPress={() => {
                        const doIt = () => run(() => ledger?.editCategory(c.id, { archived: !c.archived }));
                        if (c.archived || !ledger) return void doIt();
                        // Cảnh báo hệ quả trước khi lưu trữ: định kỳ và ngân sách đang dùng danh mục.
                        const im = ledger.categoryImpact(c.id);
                        const lines = [
                          im.activeRules > 0 ? tf('category.archive.rules', { n: im.activeRules }) : '',
                          im.budgets > 0 ? tf('category.archive.budgets', { n: im.budgets }) : '',
                        ].filter(Boolean);
                        if (lines.length === 0) return void doIt();
                        Alert.alert(t('category.archive.confirm'), lines.join('\n\n'), [
                          { text: t('common.cancel'), style: 'cancel' },
                          { text: t('common.archive'), onPress: doIt },
                        ]);
                      }}
                    />
                  </View>
                </Card>
              ))}
          </>
        )}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
