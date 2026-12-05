/**
 * Mục đích: thành phần dùng chung cho màn Gia đình — ảnh đại diện chữ cái, nhãn vai trò, hộp xác nhận giữa màn hình (FAM-10/16/17).
 * Quy tắc: hộp xác nhận là Modal tự dựng (kiểm thử được trên web), nút nguy hiểm là viền đỏ, luôn có "Hủy"; vùng chạm >= 44pt.
 */
import { Lock, type LucideIcon } from 'lucide-react-native';
import React from 'react';
import { Modal, Switch, View } from 'react-native';
import { t } from '@pfm/i18n';
import { Button, MoneyText, ProgressBar, T } from '@/components/ui';
import { useTheme, type Palette } from '@/theme';

const AVATAR_COLORS: (keyof Palette)[] = ['primary', 'income', 'warning', 'transfer'];

export function Avatar({ initial, seed = 0 }: { initial: string; seed?: number }) {
  const th = useTheme();
  const color = AVATAR_COLORS[Math.abs(seed) % AVATAR_COLORS.length]!;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: th.c[color], alignItems: 'center', justifyContent: 'center' }}
    >
      <T v="label" style={{ color: '#FFFFFF', fontWeight: '700' }}>
        {initial}
      </T>
    </View>
  );
}

/** Nhãn nhỏ: tone 'primary' (Chủ nhóm), 'neutral' (Thành viên), 'warning' (Chỉ xem/Chờ), 'error' (Hết hạn). */
export function RoleTag({ text, tone }: { text: string; tone: 'primary' | 'neutral' | 'warning' | 'error' }) {
  const th = useTheme();
  const bg = { primary: th.c.primaryTint, neutral: th.c.hairline, warning: th.c.warningTint, error: th.c.errorTint }[tone];
  const fg = { primary: 'primary', neutral: 'inkSecondary', warning: 'warning', error: 'error' }[tone] as keyof Palette;
  return (
    <View style={{ paddingHorizontal: th.s.ssm, paddingVertical: 2, borderRadius: th.r.sm, backgroundColor: bg }}>
      <T v="caption" color={fg} style={{ fontWeight: '600' }}>
        {text}
      </T>
    </View>
  );
}

export function ConfirmDialog({
  visible,
  icon: Icon,
  title,
  body,
  actionLabel,
  danger,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  icon: LucideIcon;
  title: string;
  body: string;
  actionLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const th = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: th.s.s20 }}>
        <View accessibilityViewIsModal style={{ backgroundColor: th.c.surface, borderRadius: th.r.lg, padding: th.s.s20, gap: th.s.smd }}>
          <View style={{ width: 40, height: 40, borderRadius: th.r.md, alignItems: 'center', justifyContent: 'center', backgroundColor: danger ? th.c.errorTint : th.c.primaryTint }}>
            <Icon size={22} color={danger ? th.c.error : th.c.primary} />
          </View>
          <T v="sectionTitle" accessibilityRole="header">
            {title}
          </T>
          <T color="inkSecondary">{body}</T>
          <Button kind={danger ? 'danger' : 'primary'} label={actionLabel} onPress={onConfirm} />
          <Button kind="secondary" label={t('common.cancel')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/** Dòng công tắc có tiêu đề + mô tả (FAM-05); `locked` hiện khóa và vô hiệu. */
export function ToggleRow({
  title,
  hint,
  value,
  onChange,
  locked,
  disabled,
}: {
  title: string;
  hint?: string;
  value: boolean;
  onChange?: (v: boolean) => void;
  locked?: boolean;
  disabled?: boolean;
}) {
  const th = useTheme();
  const off = locked || disabled;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, minHeight: 60, paddingHorizontal: th.s.smd, paddingVertical: th.s.ssm }}>
      <View style={{ flex: 1 }}>
        <T color={off ? 'inkTertiary' : 'ink'}>{title}</T>
        {hint ? (
          <T v="caption" color="inkTertiary">
            {hint}
          </T>
        ) : null}
      </View>
      {locked && <Lock size={16} color={th.c.inkTertiary} />}
      <Switch accessibilityLabel={title} value={value} disabled={off} onValueChange={onChange} trackColor={{ true: th.c.primary }} />
    </View>
  );
}

/** Một dòng "tên — số tiền" kèm thanh tỷ lệ (theo thành viên, theo danh mục, đóng góp). */
export function BarRow({ label, amount, pct, tone = 'primary' }: { label: string; amount: string; pct: number; tone?: keyof Palette }) {
  const th = useTheme();
  return (
    <View style={{ gap: th.s.sxs, paddingHorizontal: th.s.smd, paddingVertical: th.s.ssm, minHeight: 56, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm }}>
        <T style={{ flexShrink: 1 }}>{label}</T>
        <MoneyText text={amount} />
      </View>
      <ProgressBar pct={Math.min(100, Math.max(0, pct))} color={tone} />
    </View>
  );
}
