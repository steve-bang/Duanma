/**
 * Mục đích: tạo/sửa danh mục theo canvas CAT-02 — loại cố định, tên, biểu tượng và màu; lưu trữ/khôi phục khi sửa.
 * Quy tắc: CAT-BR-003..007 (tên không trùng trong cùng loại), CAT-BR-006 (mặc định không sửa tên/kiểu, chỉ lưu trữ),
 * loại không đổi sau khi tạo.
 * Phụ thuộc: LedgerService, categoryLook, cấu hình `categoryStyle`, ui.
 */
import { hasKey, t, tf } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { domainErrorKey } from '@/logic/authErrors';
import { categoryLook } from '@/logic/categoryStyle';
import { Button, Card, Field, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

export default function CategoryEdit() {
  const { id, type: qType } = useLocalSearchParams<{ id?: string; type?: string }>();
  const th = useTheme();
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const existing = state.kind === 'ready' ? state.data.categories.find((c) => c.id === id) : undefined;
  const type: 'expense' | 'income' = existing?.type ?? (qType === 'income' ? 'income' : 'expense');
  const readOnly = existing?.isDefault === true;

  const [name, setName] = useState<string>();
  const [icon, setIcon] = useState<string>();
  const [color, setColor] = useState<string>();
  const [open, setOpen] = useState(false);
  const [err, setErr] = useState<string>();

  const look = existing ? categoryLook(existing, cfg) : undefined;
  const curName = name ?? existing?.name ?? '';
  const curIcon = icon ?? look?.icon ?? cfg.categoryStyle.fallbackIcon;
  const curColor = color ?? look?.color ?? cfg.categoryStyle.colors[0]!;

  const run = (f: () => void): boolean => {
    try {
      f();
      bump();
      return true;
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
      return false;
    }
  };
  const save = () => {
    if (!ledger) return;
    const ok = run(() => {
      if (existing) ledger.editCategory(existing.id, { name: curName, icon: curIcon, color: curColor });
      else ledger.createCategory({ name: curName, type, icon: curIcon, color: curColor });
    });
    if (ok) router.back();
  };
  const toggleArchive = () => {
    if (!ledger || !existing) return;
    const doIt = () => {
      if (run(() => ledger.editCategory(existing.id, { archived: !existing.archived }))) router.back();
    };
    if (existing.archived) return doIt();
    // Cảnh báo hệ quả trước khi lưu trữ: định kỳ và ngân sách đang dùng danh mục.
    const im = ledger.categoryImpact(existing.id);
    const lines = [
      im.activeRules > 0 ? tf('category.archive.rules', { n: im.activeRules }) : '',
      im.budgets > 0 ? tf('category.archive.budgets', { n: im.budgets }) : '',
    ].filter(Boolean);
    if (lines.length === 0) return doIt();
    Alert.alert(t('category.archive.confirm'), lines.join('\n\n'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.archive'), onPress: doIt },
    ]);
  };

  const body = (
    <>
      <View style={{ gap: th.s.ssm }}>
        <T v="label">{t('category.type')}</T>
        <View
          style={{
            alignSelf: 'flex-start',
            paddingHorizontal: th.s.smd,
            minHeight: 32,
            justifyContent: 'center',
            borderRadius: th.r.pill,
            backgroundColor: th.c.primaryTint,
          }}
        >
          <T v="secondary" color="primary">
            {t(type === 'expense' ? 'txn.type.expense' : 'txn.type.income')}
          </T>
        </View>
        <T v="caption" color="inkTertiary">
          {t('category.type_fixed_hint')}
        </T>
      </View>
      <Field
        label={t('category.name')}
        value={curName}
        onChangeText={(v) => {
          setName(v);
          setErr(undefined);
        }}
        maxLength={cfg.nameMaxLength}
        editable={!readOnly}
        error={err}
      />
      <View style={{ gap: th.s.ssm }}>
        <T v="label">{t('category.style')}</T>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open, disabled: readOnly }}
            accessibilityLabel={`${t('category.style')}: ${curName || t('category.name')}`}
            disabled={readOnly}
            onPress={() => setOpen((v) => !v)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: th.s.s12,
              minHeight: 64,
              paddingHorizontal: th.s.smd,
            }}
          >
            <CategoryTile icon={curIcon} color={curColor} />
            <View style={{ flex: 1 }}>
              <T numberOfLines={1}>{curName || t('category.name')}</T>
              {!readOnly && (
                <T v="caption" color="inkTertiary">
                  {t('category.style_tap')}
                </T>
              )}
            </View>
            {!readOnly && <ChevronRight color={th.c.inkTertiary} size={20} />}
          </Pressable>
          {open && !readOnly && (
            <View style={{ gap: th.s.smd, padding: th.s.smd, borderTopWidth: 1, borderTopColor: th.c.hairline }}>
              <T v="label">{t('category.color')}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}>
                {cfg.categoryStyle.colors.map((c) => (
                  <Pressable
                    key={c}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: c === curColor }}
                    accessibilityLabel={`${t('category.color')} ${c}`}
                    onPress={() => setColor(c)}
                    style={{
                      width: MIN_TOUCH,
                      height: MIN_TOUCH,
                      borderRadius: MIN_TOUCH / 2,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 2,
                      borderColor: c === curColor ? th.c.ink : 'transparent',
                    }}
                  >
                    <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: c }} />
                  </Pressable>
                ))}
              </View>
              <T v="label">{t('category.icon')}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}>
                {cfg.categoryStyle.icons.map((k) => (
                  <Pressable
                    key={k}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: k === curIcon }}
                    accessibilityLabel={`${t('category.icon')} ${k}`}
                    onPress={() => setIcon(k)}
                    style={{
                      width: MIN_TOUCH,
                      height: MIN_TOUCH,
                      borderRadius: th.r.sm,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 2,
                      borderColor: k === curIcon ? th.c.primary : 'transparent',
                    }}
                  >
                    <CategoryTile icon={k} color={curColor} size={34} />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </Card>
        {readOnly && (
          <T v="caption" color="inkTertiary">
            {t('category.default_hint')}
          </T>
        )}
      </View>
      {!readOnly && <Button label={t('category.save')} onPress={save} disabled={!curName.trim()} />}
      {existing && (
        <Button
          kind="secondary"
          label={existing.archived ? t('common.restore') : t('common.archive')}
          onPress={toggleArchive}
        />
      )}
    </>
  );

  return (
    <Screen>
      <PageHeader
        title={t(existing ? 'category.edit_title' : 'category.new')}
        onBack={() => router.back()}
      />
      {id && !existing ? (
        <StateView state={state.kind === 'ready' ? { kind: 'empty' } : state} onRetry={reload} empty={{ title: t('category.empty'), body: '' }}>
          {() => null}
        </StateView>
      ) : (
        body
      )}
    </Screen>
  );
}
