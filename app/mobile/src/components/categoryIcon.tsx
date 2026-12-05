/**
 * Mục đích: vẽ biểu tượng danh mục (khóa cấu hình → hình lucide) trong ô bo góc có màu nền.
 * Quy tắc: khóa lạ → biểu tượng "tag"; biểu tượng luôn là tín hiệu thứ hai ngoài màu và tên, nên không dựa vào màu một mình.
 */
import {
  Award, Baby, Briefcase, Bus, Car, Coffee, Dumbbell, Ellipsis, Film, GraduationCap, Gift, HeartPulse, House,
  Landmark, Music, PawPrint, PiggyBank, Plane, Receipt, ShoppingBag, ShoppingCart, Smartphone, Tag, TrendingUp,
  Utensils, Wallet, Wrench, type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme';

const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, coffee: Coffee, car: Car, bus: Bus, house: House, 'shopping-bag': ShoppingBag,
  'shopping-cart': ShoppingCart, film: Film, music: Music, 'heart-pulse': HeartPulse, dumbbell: Dumbbell,
  'graduation-cap': GraduationCap, receipt: Receipt, plane: Plane, gift: Gift, baby: Baby, 'paw-print': PawPrint,
  smartphone: Smartphone, wrench: Wrench, briefcase: Briefcase, award: Award, landmark: Landmark,
  'trending-up': TrendingUp, 'piggy-bank': PiggyBank, wallet: Wallet, tag: Tag, ellipsis: Ellipsis,
};

export function CategoryTile({ icon, color, size = 40 }: { icon: string; color: string; size?: number }) {
  const th = useTheme();
  const Icon = ICONS[icon] ?? Tag;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.3),
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon color={th.c.onPrimary} size={Math.round(size * 0.5)} />
    </View>
  );
}
