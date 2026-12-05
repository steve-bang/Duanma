/**
 * Mục đích: dòng danh sách tài sản / khoản nợ theo canvas c08/c09 — ô biểu tượng theo loại, tên, loại, giá trị (và dòng phụ) bên phải, mũi tên.
 * Quy tắc: dòng là vùng chạm >= 44pt có nhãn truy cập; mục đã lưu trữ/tất toán mờ đi nhưng vẫn đọc được.
 */
import { ChevronRight } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { Card, T } from '@/components/ui';
import type { TypeLook } from '@/logic/wealthVm';
import { useTheme } from '@/theme';

export function WealthListRow({
  look, title, sub, amount, amountSub, dim, top, onPress,
}: {
  look: TypeLook;
  title: string;
  sub: string;
  /** Giá trị bên phải (đã gồm màu qua `amount` là phần tử). */
  amount: React.ReactNode;
  amountSub?: string;
  dim?: boolean;
  top?: boolean;
  onPress: () => void;
}) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${sub}${amountSub ? `, ${amountSub}` : ''}`}
      onPress={onPress}
      style={{
        flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 60, paddingHorizontal: th.s.smd,
        paddingVertical: th.s.ssm, borderTopWidth: top ? 1 : 0, borderTopColor: th.c.hairline, opacity: dim ? 0.6 : 1,
      }}
    >
      <CategoryTile icon={look.icon} color={look.color} />
      <View style={{ flex: 1 }}>
        <T numberOfLines={1} style={{ fontWeight: '500' }}>
          {title}
        </T>
        <T v="caption" color="inkTertiary" numberOfLines={1}>
          {sub}
        </T>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        {amount}
        {amountSub ? (
          <T v="caption" color="inkTertiary">
            {amountSub}
          </T>
        ) : null}
      </View>
      <ChevronRight color={th.c.inkTertiary} size={20} />
    </Pressable>
  );
}

/** Thẻ gom các dòng (không đệm, có đường kẻ giữa các dòng do từng dòng tự vẽ). */
export function WealthListCard({ children }: { children: React.ReactNode }) {
  return <Card style={{ padding: 0 }}>{children}</Card>;
}

/** Thẻ các cặp "nhãn — giá trị" (chi tiết tài sản/khoản nợ). Bỏ qua dòng không có giá trị. */
export function InfoCard({ rows }: { rows: { label: string; value?: string }[] }) {
  const th = useTheme();
  const shown = rows.filter((r) => r.value !== undefined && r.value !== '');
  if (shown.length === 0) return null;
  return (
    <Card style={{ padding: 0 }}>
      {shown.map((r, i) => (
        <View
          key={r.label}
          style={{
            flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: th.s.smd, minHeight: 44,
            paddingHorizontal: th.s.smd, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline,
          }}
        >
          <T v="secondary" color="inkSecondary">
            {r.label}
          </T>
          <T v="secondary" style={{ flexShrink: 1, textAlign: 'right' }}>
            {r.value}
          </T>
        </View>
      ))}
    </Card>
  );
}

/** Nhãn nhỏ bo tròn (loại tài sản/khoản nợ, trạng thái). */
export function Badge({ text }: { text: string }) {
  const th = useTheme();
  return (
    <View style={{ paddingHorizontal: th.s.ssm, paddingVertical: 2, borderRadius: th.r.sm, backgroundColor: th.c.primaryTint }}>
      <T v="caption" color="primary" style={{ fontWeight: '600' }}>
        {text}
      </T>
    </View>
  );
}
