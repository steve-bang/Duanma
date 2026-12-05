/**
 * Mục đích: thẻ danh sách giao dịch gần đây (ô chữ cái đầu có màu theo loại, tiêu đề, "Hôm nay · Tài khoản", số tiền).
 * Dùng chung cho Tổng quan và Chi tiết tài khoản. Khi ẩn số dư, số tiền từng dòng bị che.
 */
import React from 'react';
import { Pressable, View } from 'react-native';
import { Card, MoneyText, T } from '@/components/ui';
import type { RecentRow } from '@/logic/homeVm';
import { useTheme } from '@/theme';

export function RecentRowsCard({
  rows,
  hide,
  onPress,
}: {
  rows: RecentRow[];
  hide: boolean;
  onPress: (r: RecentRow) => void;
}) {
  const th = useTheme();
  return (
    <Card style={{ padding: 0 }}>
      {rows.map((r, i) => (
        <Pressable
          key={r.id}
          accessibilityRole="button"
          accessibilityLabel={`${r.title}, ${hide ? '' : r.amountText}`}
          onPress={() => onPress(r)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: th.s.s12,
            minHeight: 56,
            paddingHorizontal: th.s.smd,
            borderTopWidth: i === 0 ? 0 : 1,
            borderTopColor: th.c.hairline,
          }}
        >
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor:
                r.kind === 'income' ? th.c.incomeTint : r.kind === 'expense' ? th.c.expenseTint : th.c.muted,
            }}
          >
            <T
              v="cardTitle"
              color={r.kind === 'income' ? 'income' : r.kind === 'expense' ? 'expense' : 'ink'}
            >
              {r.initial}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <T numberOfLines={1}>{r.title}</T>
            <T v="caption" color="inkTertiary" numberOfLines={1}>
              {r.meta}
            </T>
          </View>
          <MoneyText text={hide ? '•••••' : r.amountText} kind={r.kind} />
        </Pressable>
      ))}
    </Card>
  );
}
