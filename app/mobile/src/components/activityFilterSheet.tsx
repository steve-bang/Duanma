/**
 * Mục đích: sheet đáy "Bộ lọc" của Hoạt động (ACT-03) — loại, tài khoản, danh mục, khoảng ngày; Đặt lại / Áp dụng.
 * Quy tắc: TXN-BR-020 (lọc/tìm); ngày nhập DD/MM/YYYY, "từ" không được sau "đến".
 */
import { t, type MessageKey } from '@pfm/i18n';
import type { Account, Category } from '@pfm/domain';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Button, Choice, Field, T } from '@/components/ui';
import { EMPTY_FILTER, type ActivityFilter } from '@/logic/activityVm';
import { categoryOption } from '@/logic/categoryStyle';
import { formatDate, parseDateInput } from '@/logic/format';
import { useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export function ActivityFilterSheet({
  visible, onClose, filter, onApply, accounts, categories,
}: {
  visible: boolean; onClose: () => void; filter: ActivityFilter; onApply: (f: ActivityFilter) => void;
  accounts: Account[]; categories: Category[];
}) {
  const th = useTheme();
  const { cfg } = useRuntime();
  const [draft, setDraft] = useState(filter);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [err, setErr] = useState<{ from?: MessageKey; to?: MessageKey }>({});
  // Mở sheet thì lấy lại bộ lọc đang áp dụng.
  useEffect(() => {
    if (!visible) return;
    setDraft(filter);
    setFrom(filter.from ? formatDate(filter.from) : '');
    setTo(filter.to ? formatDate(filter.to) : '');
    setErr({});
  }, [visible]);
  const apply = () => {
    const a = from.trim() === '' ? undefined : (parseDateInput(from) ?? null);
    const b = to.trim() === '' ? undefined : (parseDateInput(to) ?? null);
    const e: typeof err = {};
    if (a === null) e.from = 'error.date_invalid';
    if (b === null) e.to = 'error.date_invalid';
    if (!e.from && !e.to && a && b && a > b) e.to = 'reports.filter.error.order';
    setErr(e);
    if (e.from || e.to) return;
    onApply({ ...draft, from: a ?? undefined, to: b ?? undefined });
    onClose();
  };
  const reset = () => {
    onApply({ ...EMPTY_FILTER, query: filter.query });
    onClose();
  };
  const cats = categories.filter((c) => !c.archived);
  // Thu và chi có thể trùng tên (ví dụ "Khác"): thêm loại vào nhãn để phân biệt.
  const categoryLabel = (c: Category) =>
    cats.some((o) => o.id !== c.id && o.name === c.name)
      ? `${c.name} (${t(c.type === 'income' ? 'txn.type.income' : 'txn.type.expense')})`
      : c.name;
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={t('reports.filter.close')} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      <View accessibilityViewIsModal style={{ maxHeight: '90%', backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg }}>
        <ScrollView contentContainerStyle={{ padding: th.s.s20, gap: th.s.smd }} keyboardShouldPersistTaps="handled">
          <T v="sectionTitle" accessibilityRole="header">{t('activity.filter.title')}</T>
          <T v="label">{t('activity.filter.type')}</T>
          <Choice
            label={t('activity.filter.type')}
            value={draft.type}
            onChange={(type) => setDraft({ ...draft, type })}
            options={[
              { value: 'all', label: t('activity.filter.all') },
              { value: 'expense', label: t('txn.type.expense') },
              { value: 'income', label: t('txn.type.income') },
              { value: 'transfer', label: t('txn.type.transfer') },
              { value: 'refund', label: t('txn.type.refund') },
            ]}
          />
          {accounts.length > 1 && (
            <>
              <T v="label">{t('activity.filter.account')}</T>
              <Choice
                label={t('activity.filter.account')}
                value={draft.accountId}
                onChange={(accountId) => setDraft({ ...draft, accountId })}
                options={[{ value: 'all', label: t('activity.filter.all') }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]}
              />
            </>
          )}
          {cats.length > 0 && (
            <>
              <T v="label">{t('activity.filter.category')}</T>
              <Choice
                label={t('activity.filter.category')}
                value={draft.categoryId}
                onChange={(categoryId) => setDraft({ ...draft, categoryId })}
                options={[{ value: 'all', label: t('activity.filter.all') }, ...cats.map((c) => categoryOption(c, cfg, categoryLabel(c)))]}
              />
            </>
          )}
          <T v="label">{t('activity.filter.time')}</T>
          <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
            <View style={{ flex: 1 }}>
              <Field label={t('reports.filter.from')} value={from} onChangeText={setFrom} help={t('txn.date.help')} keyboardType="numbers-and-punctuation" error={err.from} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label={t('reports.filter.to')} value={to} onChangeText={setTo} help={t('txn.date.help')} keyboardType="numbers-and-punctuation" error={err.to} />
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
            <View style={{ flex: 1 }}><Button kind="secondary" label={t('reports.filter.reset')} onPress={reset} /></View>
            <View style={{ flex: 1 }}><Button label={t('reports.filter.apply')} onPress={apply} /></View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
