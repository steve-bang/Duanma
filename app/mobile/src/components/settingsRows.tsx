/**
 * Mục đích: khối danh sách cài đặt theo canvas c14 — nhãn nhóm, thẻ gom dòng (biểu tượng, tiêu đề, dòng phụ, mũi tên hoặc phần tử bên phải).
 * Quy tắc: mỗi dòng là một vùng chạm >= 44pt có nhãn truy cập; dòng chỉ có công tắc không phải nút.
 */
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Card, T } from '@/components/ui';
import { MIN_TOUCH, useTheme } from '@/theme';

export function SettingsGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const th = useTheme();
  const rows = React.Children.toArray(children);
  return (
    <View style={{ gap: th.s.ssm }}>
      {title ? (
        <T v="secondary" color="inkSecondary" accessibilityRole="header">
          {title}
        </T>
      ) : null}
      <Card style={{ padding: 0 }}>
        {rows.map((r, i) => (
          <View key={i} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
            {r}
          </View>
        ))}
      </Card>
    </View>
  );
}

export function SettingsRow({
  icon: Icon,
  title,
  subtitle,
  onPress,
  right,
  danger,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  /** Bỏ trống: dòng không bấm được (ví dụ dòng có công tắc). */
  onPress?: () => void;
  right?: React.ReactNode;
  danger?: boolean;
}) {
  const th = useTheme();
  const body = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 56, paddingHorizontal: th.s.smd }}>
      <Icon color={danger ? th.c.error : th.c.inkSecondary} size={22} />
      <View style={{ flex: 1, paddingVertical: th.s.ssm }}>
        <T color={danger ? 'error' : 'ink'} style={{ fontWeight: '500' }}>
          {title}
        </T>
        {subtitle ? (
          <T v="caption" color="inkTertiary">
            {subtitle}
          </T>
        ) : null}
      </View>
      {right ?? (onPress && !danger ? <ChevronRight color={th.c.inkTertiary} size={20} /> : null)}
    </View>
  );
  if (!onPress) return <View style={{ minHeight: MIN_TOUCH }}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title} onPress={onPress}>
      {body}
    </Pressable>
  );
}
