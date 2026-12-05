/** Mục đích: ô biểu tượng loại tài khoản (Ngân hàng, Tiền mặt, Ví điện tử) theo canvas ACC-01/03. */
import type { AccountKind } from '@pfm/domain';
import { Banknote, Landmark, Smartphone, type LucideIcon } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme';

export const ACCOUNT_ICONS: Record<AccountKind, LucideIcon> = {
  bank: Landmark,
  cash: Banknote,
  ewallet: Smartphone,
};

export function AccountTile({ kind, size = 40 }: { kind: AccountKind; size?: number }) {
  const th = useTheme();
  const Icon = ACCOUNT_ICONS[kind];
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        backgroundColor: th.c.primaryTint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={th.c.primary} size={Math.round(size * 0.5)} />
    </View>
  );
}
