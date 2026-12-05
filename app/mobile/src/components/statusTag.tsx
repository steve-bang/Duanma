/** Mục đích: nhãn trạng thái nhỏ có màu theo sắc thái (thành công / cảnh báo / lỗi / thông tin / trung tính). Màu luôn đi kèm chữ. */
import React from 'react';
import { View } from 'react-native';
import { T } from '@/components/ui';
import { useTheme } from '@/theme';

export type Tone = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export function StatusTag({ text, tone = 'neutral' }: { text: string; tone?: Tone }) {
  const th = useTheme();
  const map = {
    success: [th.c.incomeTint, 'success'],
    warning: [th.c.warningTint, 'warning'],
    error: [th.c.errorTint, 'error'],
    info: [th.c.primaryTint, 'primary'],
    neutral: [th.c.hairline, 'inkSecondary'],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ paddingHorizontal: th.s.ssm, paddingVertical: 2, borderRadius: th.r.sm, backgroundColor: bg, alignSelf: 'flex-start' }}>
      <T v="caption" color={fg} style={{ fontWeight: '600' }}>
        {text}
      </T>
    </View>
  );
}
