/**
 * Mục đích: danh sách giao dịch nhóm theo ngày (ACT-01) — tiêu đề ngày kèm tổng thu−chi, dòng có ô biểu tượng, tiêu đề, dòng phụ, số tiền.
 * Quy tắc: số tiền có dấu +/− đi kèm màu (không chỉ dựa vào màu); khi ẩn số dư thì không dùng ở đây (Hoạt động luôn hiện đủ như trước).
 */
import { ArrowLeftRight, Landmark, SlidersHorizontal, Undo2, type LucideIcon } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { Card, MoneyText, T } from '@/components/ui';
import type { ActivityGroup, TxnTileVm } from '@/logic/activityVm';
import { useTheme, type Palette } from '@/theme';

const ICONS: Record<'transfer' | 'refund' | 'adjustment' | 'debt', { Icon: LucideIcon; tint: keyof Palette; ink: keyof Palette }> = {
  transfer: { Icon: ArrowLeftRight, tint: 'transferTint', ink: 'transfer' },
  refund: { Icon: Undo2, tint: 'incomeTint', ink: 'income' },
  adjustment: { Icon: SlidersHorizontal, tint: 'muted', ink: 'inkSecondary' },
  debt: { Icon: Landmark, tint: 'muted', ink: 'inkSecondary' },
};

/** Ô biểu tượng của một giao dịch: danh mục (thu/chi) hoặc biểu tượng theo loại. */
export function TxnTile({ tile }: { tile: TxnTileVm }) {
  const th = useTheme();
  if (tile.kind === 'category') return <CategoryTile icon={tile.look.icon} color={tile.look.color} />;
  const { Icon, tint, ink } = ICONS[tile.icon];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: th.c[tint] }}
    >
      <Icon color={th.c[ink]} size={20} />
    </View>
  );
}

export function ActivityGroups({
  groups,
  onPress,
}: {
  groups: ActivityGroup[];
  onPress: (id: string) => void;
}) {
  const th = useTheme();
  return (
    <>
      {groups.map((g) => (
        <View key={g.date} style={{ gap: th.s.ssm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm }}>
            <T v="secondary" color="inkSecondary" accessibilityRole="header">
              {g.label}
            </T>
            {g.totalText && (
              <T v="secondary" color={g.totalKind === 'neutral' ? 'inkSecondary' : g.totalKind}>
                {g.totalText}
              </T>
            )}
          </View>
          <Card style={{ padding: 0 }}>
            {g.rows.map((r, i) => (
              <Pressable
                key={r.id}
                accessibilityRole="button"
                accessibilityLabel={`${r.title}, ${r.amountText}, ${g.label}`}
                onPress={() => onPress(r.id)}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 60, paddingHorizontal: th.s.smd,
                  paddingVertical: th.s.ssm, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline,
                }}
              >
                <TxnTile tile={r.tile} />
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{r.title}</T>
                  {r.subtitle !== '' && (
                    <T v="caption" color="inkTertiary" numberOfLines={1}>
                      {r.subtitle}
                    </T>
                  )}
                </View>
                <MoneyText kind={r.kind} text={r.amountText} />
              </Pressable>
            ))}
          </Card>
        </View>
      ))}
    </>
  );
}
