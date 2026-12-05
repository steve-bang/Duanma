/**
 * Mục đích: danh sách danh mục thu/chi theo canvas CAT-01 — hai tab, biểu tượng và màu, nhãn Mặc định, mục đã lưu trữ.
 * Quy tắc: CAT-BR-006 (danh mục mặc định không sửa tên, chỉ lưu trữ), không xóa cứng; tạo/sửa ở màn `categories/edit`.
 * Phụ thuộc: useData, categoryLook, ui.
 */
import { t, tf } from '@pfm/i18n';
import type { Category } from '@pfm/domain';
import { useRouter } from 'expo-router';
import { Archive, ChevronRight, Plus } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { readyOrEmpty } from '@/logic/screenState';
import { categoryLook } from '@/logic/categoryStyle';
import { Button, Card, IconButton, PageHeader, Screen, StateView, T, UnderlineTabs } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function Categories() {
  const th = useTheme();
  const router = useRouter();
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [showArchived, setShowArchived] = useState(false);
  const add = () => router.push({ pathname: '/categories/edit', params: { type } });
  const shown =
    state.kind === 'ready'
      ? readyOrEmpty(state.data, state.data.categories.filter((c) => c.type === type).length === 0)
      : state;

  const row = (c: Category, i: number) => {
    const look = categoryLook(c, cfg);
    return (
      <Pressable
        key={c.id}
        accessibilityRole="button"
        accessibilityLabel={c.isDefault ? `${c.name}, ${t('category.default_badge')}` : c.name}
        onPress={() => router.push({ pathname: '/categories/edit', params: { id: c.id } })}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: th.s.s12,
          minHeight: 60,
          paddingHorizontal: th.s.smd,
          borderTopWidth: i === 0 ? 0 : 1,
          borderTopColor: th.c.hairline,
          opacity: c.archived ? 0.7 : 1,
        }}
      >
        <CategoryTile icon={look.icon} color={look.color} />
        <View style={{ flex: 1 }}>
          <T numberOfLines={1}>{c.name}</T>
        </View>
        {c.isDefault && (
          <View
            style={{
              paddingHorizontal: th.s.ssm,
              paddingVertical: 2,
              borderRadius: th.r.sm,
              backgroundColor: th.c.muted,
            }}
          >
            <T v="caption" color="inkSecondary">
              {t('category.default_badge')}
            </T>
          </View>
        )}
        <ChevronRight color={th.c.inkTertiary} size={20} />
      </Pressable>
    );
  };

  return (
    <Screen
      scroll
    >
      <PageHeader
        title={t('category.list')}
        onBack={() => router.back()}
        right={
          <IconButton label={t(type === 'expense' ? 'category.add_expense' : 'category.add_income')} onPress={add}>
            <Plus color={th.c.ink} size={24} />
          </IconButton>
        }
      />
      <UnderlineTabs
        value={type}
        onChange={(v) => {
          setType(v);
          setShowArchived(false);
        }}
        options={[
          { value: 'expense', label: t('txn.type.expense') },
          { value: 'income', label: t('txn.type.income') },
        ]}
      />
      <StateView state={shown} onRetry={reload} empty={{ title: t('category.empty'), body: '' }}>
        {(d) => {
          const all = d.categories.filter((c) => c.type === type);
          const active = all.filter((c) => !c.archived);
          const archived = all.filter((c) => c.archived);
          return (
            <>
              {active.length > 0 && <Card style={{ padding: 0, overflow: 'hidden' }}>{active.map(row)}</Card>}
              <T v="caption" color="inkTertiary">
                {t('category.list_note')}
              </T>
              {archived.length > 0 && (
                <Card style={{ padding: 0, overflow: 'hidden' }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showArchived }}
                    onPress={() => setShowArchived((v) => !v)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: th.s.s12,
                      minHeight: MIN_TOUCH + 12,
                      paddingHorizontal: th.s.smd,
                    }}
                  >
                    <Archive color={th.c.inkSecondary} size={22} />
                    <View style={{ flex: 1 }}>
                      <T>{t('category.archived_row')}</T>
                      <T v="caption" color="inkTertiary">
                        {tf('category.archived_count', { n: archived.length })}
                      </T>
                    </View>
                    <ChevronRight
                      color={th.c.inkTertiary}
                      size={20}
                      style={{ transform: [{ rotate: showArchived ? '90deg' : '0deg' }] }}
                    />
                  </Pressable>
                  {showArchived && archived.map((c, i) => row(c, i + 1))}
                </Card>
              )}
            </>
          );
        }}
      </StateView>
      <Button
        kind="secondary"
        label={t(type === 'expense' ? 'category.add_expense' : 'category.add_income')}
        onPress={add}
      />
    </Screen>
  );
}
