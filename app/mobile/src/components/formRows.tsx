/** Mục đích: dòng chọn của biểu mẫu (biểu tượng, nhãn nhỏ, giá trị, mũi tên) — bấm để mở bảng chọn; nhiều dòng gộp trong một thẻ. */
import { t } from '@pfm/i18n';
import { CalendarDays, ChevronRight } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { BottomSheet } from '@/components/sheet';
import { parseDateInput } from '@/logic/format';
import { Button, Choice, Field, T } from '@/components/ui';
import { MIN_TOUCH, useTheme } from '@/theme';

export function SelectRow({ icon, label, value, onPress, first, error }: { icon?: React.ReactNode; label: string; value: string; onPress: () => void; first?: boolean; error?: string }) {
  const th = useTheme();
  return (
    <View style={{ borderTopWidth: first ? 0 : 1, borderTopColor: th.c.hairline }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={onPress}
        style={{ minHeight: MIN_TOUCH + 12, flexDirection: 'row', alignItems: 'center', gap: th.s.s12, paddingHorizontal: th.s.smd }}
      >
        {icon}
        <View style={{ flex: 1 }}>
          <T v="caption" color="inkTertiary">{label}</T>
          <T>{value}</T>
        </View>
        <ChevronRight size={18} color={th.c.inkTertiary} />
      </Pressable>
      {error ? (
        <View style={{ paddingHorizontal: th.s.smd, paddingBottom: th.s.ssm }}>
          <T v="caption" color="error">{error}</T>
        </View>
      ) : null}
    </View>
  );
}

/** Dòng chọn ngày (DD/MM/YYYY): bấm mở bảng đáy có ô nhập; `optional` cho phép xóa ngày. Giá trị rỗng = chưa chọn. */
export function DateRow({ label, value, onChange, optional, first, error, help }: { label: string; value: string; onChange: (v: string) => void; optional?: boolean; first?: boolean; error?: string; help?: string }) {
  const th = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [err, setErr] = useState<string>();
  const apply = () => {
    if (text.trim() === '' && optional) onChange('');
    else if (parseDateInput(text)) onChange(text.trim());
    else return setErr(t('error.date_invalid'));
    setOpen(false);
  };
  return (
    <>
      <SelectRow
        first={first}
        icon={<CalendarDays size={20} color={th.c.inkSecondary} />}
        label={optional ? `${label} (${t('common.optional')})` : label}
        value={value || t('form.date.none')}
        error={error}
        onPress={() => {
          setText(value);
          setErr(undefined);
          setOpen(true);
        }}
      />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        <Field label={label} value={text} onChangeText={(v) => { setText(v); setErr(undefined); }} keyboardType="numbers-and-punctuation" help={help} error={err} />
        {optional && <Button kind="secondary" label={t('form.date.clear')} onPress={() => { onChange(''); setOpen(false); }} />}
        <Button label={t('form.done')} onPress={apply} />
      </BottomSheet>
    </>
  );
}

/** Dòng chọn loại có biểu tượng màu: bấm mở bảng đáy liệt kê các loại (từ cấu hình). */
export function TypeRow({ label, value, options, onChange, first }: { label: string; value: string; options: { value: string; label: string; look: { icon: string; color: string } }[]; onChange: (v: string) => void; first?: boolean }) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <>
      <SelectRow first={first} icon={cur ? <CategoryTile icon={cur.look.icon} color={cur.look.color} size={28} /> : undefined} label={label} value={cur?.label ?? ''} onPress={() => setOpen(true)} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={label}>
        <Choice label={label} value={value} onChange={(v) => { onChange(v); setOpen(false); }} options={options} />
      </BottomSheet>
    </>
  );
}
