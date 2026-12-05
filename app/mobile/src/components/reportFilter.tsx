/**
 * Mục đích: thanh chọn kỳ và tài khoản của Báo cáo (hai chip) và sheet "Kỳ và bộ lọc" (REP-05).
 * Quy tắc liên quan: REP-BR-001/005/006; khoảng ngày tùy chọn phải đủ hai đầu, đầu <= cuối, không ở tương lai.
 * Phụ thuộc: ui, logic/periodReport, runtime/reportFilterStore, AppRuntime.
 */
import { t, type MessageKey } from '@pfm/i18n';
import type { Account } from '@pfm/domain';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { formatDate, localToday, parseDateInput } from '@/logic/format';
import {
  activePreset, defaultFilter, isFuturePeriod, periodLabel, presetFilter, shiftPeriod, validateCustomRange,
  type PeriodPreset, type ReportFilter,
} from '@/logic/periodReport';
import { Button, Choice, Field, IconButton, T } from '@/components/ui';
import { resetReportFilter, setReportFilter, useReportFilter } from '@/runtime/reportFilterStore';
import { MIN_TOUCH, useTheme } from '@/theme';

/** Nhãn kỳ cho chip: "Tháng 12/2026", "Quý 4/2026", "Năm 2026" hoặc "01/12/2026 – 15/12/2026". */
export function periodChipLabel(f: ReportFilter): string {
  if (f.kind === 'custom') return `${f.from ? formatDate(f.from) : ''} – ${f.to ? formatDate(f.to) : ''}`;
  return `${t(`reports.kind.${f.kind}` as MessageKey)} ${periodLabel(f.kind, f.anchor)}`;
}

/** Nhãn tài khoản cho chip. */
export const accountChipLabel = (f: ReportFilter, accounts: Account[]): string =>
  accounts.find((a) => a.id === f.accountId)?.name ?? t('reports.filter.all_accounts');

const PRESETS: PeriodPreset[] = ['this_month', 'last_month', 'this_quarter', 'this_year'];

/** Hai chip (kỳ, tài khoản) mở sheet lọc; kèm mũi tên lùi/tiến kỳ khi không phải khoảng tùy chọn. */
export function ReportFilterBar({ accounts, open, onOpenChange }: { accounts: Account[]; open: boolean; onOpenChange: (v: boolean) => void }) {
  const th = useTheme();
  const f = useReportFilter();
  const thisMonth = localToday(new Date()).slice(0, 7);
  const arrows = f.kind !== 'custom';
  const kind = f.kind === 'custom' ? 'month' : f.kind;
  const canNext = arrows && !isFuturePeriod(shiftPeriod(kind, f.anchor, 1), thisMonth);
  const chip = (label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('reports.filter.open')}: ${label}`}
      onPress={() => onOpenChange(true)}
      style={{
        minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: th.s.sxs, paddingHorizontal: th.s.smd,
        borderRadius: th.r.pill, borderWidth: 1, borderColor: th.c.borderControl, backgroundColor: th.c.surface,
      }}
    >
      <T v="secondary">{label}</T>
      <ChevronDown color={th.c.inkSecondary} size={16} />
    </Pressable>
  );
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, flexWrap: 'wrap' }}>
        {arrows && (
          <IconButton label={t('reports.prev_month')} onPress={() => setReportFilter({ ...f, kind, anchor: shiftPeriod(kind, f.anchor, -1) })}>
            <ChevronLeft color={th.c.ink} size={22} />
          </IconButton>
        )}
        {chip(periodChipLabel(f))}
        {arrows && (
          <IconButton label={t('reports.next_month')} onPress={() => canNext && setReportFilter({ ...f, kind, anchor: shiftPeriod(kind, f.anchor, 1) })}>
            <ChevronRight color={canNext ? th.c.ink : th.c.inkTertiary} size={22} />
          </IconButton>
        )}
        {chip(accountChipLabel(f, accounts))}
      </View>
      <FilterSheet visible={open} onClose={() => onOpenChange(false)} accounts={accounts} />
    </>
  );
}

/** Sheet đáy "Kỳ và bộ lọc": chọn nhanh hoặc khoảng ngày, tài khoản; Đặt lại / Áp dụng. */
export function FilterSheet({ visible, onClose, accounts, showAccount = true, note }: { visible: boolean; onClose: () => void; accounts: Account[]; /** false: ẩn lựa chọn tài khoản (màn chỉ cần kỳ, ví dụ Tổng quan). */ showAccount?: boolean; note?: string }) {
  const th = useTheme();
  const applied = useReportFilter();
  const today = localToday(new Date());
  const thisMonth = today.slice(0, 7);
  const [draft, setDraft] = useState<ReportFilter>(applied);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [err, setErr] = useState<MessageKey>();

  // Mở sheet thì lấy lại bộ lọc đang áp dụng.
  useEffect(() => {
    if (!visible) return;
    setDraft(applied);
    setFrom(applied.from ? formatDate(applied.from) : '');
    setTo(applied.to ? formatDate(applied.to) : '');
    setErr(undefined);
  }, [visible]);

  const preset = draft.kind === 'custom' ? 'custom' : (activePreset(draft, thisMonth) ?? undefined);
  const apply = () => {
    if (draft.kind === 'custom') {
      const a = parseDateInput(from) ?? undefined;
      const b = parseDateInput(to) ?? undefined;
      const v = validateCustomRange(a, b, today);
      if (v !== 'ok') return setErr(`reports.filter.error.${v}` as MessageKey);
      setReportFilter({ ...draft, from: a, to: b });
    } else setReportFilter(draft);
    onClose();
  };
  const reset = () => {
    resetReportFilter();
    setDraft(defaultFilter(thisMonth));
    setErr(undefined);
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={t('reports.filter.close')} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      <View accessibilityViewIsModal style={{ maxHeight: '85%', backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg }}>
        <ScrollView contentContainerStyle={{ padding: th.s.s20, gap: th.s.smd }} keyboardShouldPersistTaps="handled">
          <T v="sectionTitle" accessibilityRole="header">{t('reports.filter.title')}</T>
          <Choice
            label={t('reports.filter.title')}
            value={preset}
            onChange={(v) => {
              setErr(undefined);
              if (v === 'custom') setDraft({ ...draft, kind: 'custom' });
              else setDraft({ ...draft, ...presetFilter(v, thisMonth), from: undefined, to: undefined });
            }}
            options={[
              ...PRESETS.map((p) => ({ value: p, label: t(`reports.filter.${p}` as MessageKey) })),
              { value: 'custom' as const, label: t('reports.filter.custom') },
            ]}
          />
          {draft.kind === 'custom' && (
            <>
              <Field label={t('reports.filter.from')} value={from} onChangeText={setFrom} help={t('txn.date.help')} keyboardType="numbers-and-punctuation" />
              <Field label={t('reports.filter.to')} value={to} onChangeText={setTo} help={t('txn.date.help')} keyboardType="numbers-and-punctuation" error={err} />
            </>
          )}
          {showAccount && <T v="label">{t('reports.filter.account')}</T>}
          {showAccount && <Choice
            label={t('reports.filter.account')}
            value={draft.accountId ?? 'all'}
            onChange={(v) => setDraft({ ...draft, accountId: v === 'all' ? undefined : v })}
            options={[
              { value: 'all', label: t('reports.filter.all_accounts') },
              ...accounts.filter((a) => !a.archived).map((a) => ({ value: a.id, label: a.name })),
            ]}
          />}
          {note ? <T v="secondary" color="inkTertiary">{note}</T> : null}
          {err && draft.kind !== 'custom' ? <T v="secondary" color="error">{t(err)}</T> : null}
          <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
            <View style={{ flex: 1 }}><Button kind="secondary" label={t('reports.filter.reset')} onPress={reset} /></View>
            <View style={{ flex: 1 }}><Button label={t('reports.filter.apply')} onPress={apply} /></View>
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
