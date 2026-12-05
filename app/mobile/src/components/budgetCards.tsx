/**
 * Mục đích: các khối giao diện của màn Ngân sách theo canvas c07 — chip tháng + sheet chọn tháng, thẻ ngân sách tổng, dòng theo danh mục.
 * Quy tắc: BUD-BR-011 (vượt vẫn hiển thị > 100%); mức không chỉ dựa vào màu (có nhãn chữ "Sắp vượt"/"Vượt"/"Đã dùng hết").
 */
import { t, tf } from '@pfm/i18n';
import { ChevronDown, CalendarDays } from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { Card, ProgressBar, T } from '@/components/ui';
import { levelBadgeText, type BudgetItem } from '@/logic/budgetVm';
import type { BudgetLevel } from '@/logic/planVm';
import { monthLabel } from '@/logic/reportVm';
import { MIN_TOUCH, useTheme, type Palette } from '@/theme';

const BAR: Record<BudgetLevel, keyof Palette> = { ok: 'primary', warn: 'warningFill', reached: 'warningFill', over: 'error' };
const INK: Record<BudgetLevel, keyof Palette> = { ok: 'inkSecondary', warn: 'warning', reached: 'warning', over: 'error' };

function LevelBadge({ item }: { item: BudgetItem }) {
  const th = useTheme();
  if (item.level === 'ok') return <T v="secondary" color="inkSecondary">{levelBadgeText(item)}</T>;
  const over = item.level === 'over';
  return (
    <View
      style={{
        paddingHorizontal: th.s.ssm, paddingVertical: 2, borderRadius: th.r.sm,
        backgroundColor: over ? th.c.errorTint : th.c.warningTint,
      }}
    >
      <T v="caption" color={over ? 'error' : 'warning'} style={{ fontWeight: '600' }}>
        {levelBadgeText(item)}
      </T>
    </View>
  );
}

/** Chip tháng (mở sheet chọn tháng) và nhãn "Hàng tháng · 01–31/12" bên phải. */
export function MonthChip({ month, span, onPress }: { month: string; span: string; onPress: () => void }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: th.s.ssm }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('budget.month_pick')}: ${t('reports.month')} ${monthLabel(month)}`}
        onPress={onPress}
        style={{
          minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: th.s.sxs, paddingHorizontal: th.s.smd,
          borderRadius: th.r.pill, borderWidth: 1, borderColor: th.c.borderControl, backgroundColor: th.c.surface,
        }}
      >
        <CalendarDays color={th.c.inkSecondary} size={16} />
        <T v="secondary">{`${t('reports.month')} ${monthLabel(month)}`}</T>
        <ChevronDown color={th.c.inkSecondary} size={16} />
      </Pressable>
      <T v="caption" color="inkTertiary" numberOfLines={1} style={{ flexShrink: 1 }}>
        {tf('budget.monthly', { span })}
      </T>
    </View>
  );
}

/** Sheet đáy liệt kê các tháng (từ cấu hình); tháng đang chọn được đánh dấu. */
export function MonthSheet({
  visible, months, value, onPick, onClose,
}: {
  visible: boolean; months: string[]; value: string; onPick: (m: string) => void; onClose: () => void;
}) {
  const th = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={t('reports.filter.close')} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      <View accessibilityViewIsModal style={{ maxHeight: '70%', backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg }}>
        <ScrollView contentContainerStyle={{ padding: th.s.s20, gap: th.s.sxs }}>
          <T v="sectionTitle" accessibilityRole="header">{t('budget.month_pick')}</T>
          {months.map((m) => {
            const on = m === value;
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => onPick(m)}
                style={{
                  minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: th.s.smd, borderRadius: th.r.md,
                  backgroundColor: on ? th.c.primaryTint : 'transparent',
                }}
              >
                <T color={on ? 'primary' : 'ink'} style={{ fontWeight: on ? '600' : '400' }}>{`${t('reports.month')} ${monthLabel(m)}`}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}

/** Thẻ "Ngân sách tổng": số đã chi lớn, thanh tiến độ, "Còn/Vượt …" và "Còn N ngày". */
export function BudgetTotalCard({
  item, money, daysLeft, onPress,
}: {
  item: BudgetItem; money: (v: number) => string; daysLeft: number | null; onPress: () => void;
}) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('budget.total_title')}, ${levelBadgeText(item)}, ${money(item.actualMinor)} / ${money(item.limitMinor)}`}
      onPress={onPress}
    >
      <Card style={{ gap: th.s.ssm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="cardTitle">{t('budget.total_title')}</T>
          <LevelBadge item={item} />
        </View>
        <T v="amount" color={item.level === 'over' ? 'error' : 'ink'}>{money(item.actualMinor)}</T>
        <T v="caption" color="inkTertiary">{tf('budget.spent_in', { limit: money(item.limitMinor) })}</T>
        <ProgressBar pct={item.pct} color={BAR[item.level]} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm }}>
          <T v="secondary" color={item.level === 'over' ? 'error' : 'inkSecondary'}>
            {item.overMinor > 0
              ? tf('budget.over_money', { amount: money(item.overMinor) })
              : tf('budget.left_money', { amount: money(item.remainingMinor) })}
          </T>
          {daysLeft !== null && <T v="secondary" color="inkSecondary">{tf('budget.days_left', { n: daysLeft })}</T>}
        </View>
        {item.hasFxNote && <T v="caption" color="inkTertiary">{t('budget.fx_note')}</T>}
      </Card>
    </Pressable>
  );
}

/** Danh sách ngân sách theo danh mục: ô biểu tượng màu, tên, "đã chi / hạn mức", nhãn mức và thanh tiến độ. */
export function BudgetItemsCard({
  items, money, onPress,
}: {
  items: BudgetItem[]; money: (v: number) => string; onPress: (id: string) => void;
}) {
  const th = useTheme();
  return (
    <Card style={{ padding: 0 }}>
      {items.map((it, i) => (
        <Pressable
          key={it.id}
          accessibilityRole="button"
          accessibilityLabel={`${it.title}, ${levelBadgeText(it)}, ${money(it.actualMinor)} / ${money(it.limitMinor)}`}
          onPress={() => onPress(it.id)}
          style={{
            gap: th.s.ssm, padding: th.s.smd, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12 }}>
            <CategoryTile icon={it.look.icon} color={it.look.color} />
            <View style={{ flex: 1 }}>
              <T numberOfLines={1} style={{ fontWeight: '500' }}>{it.title}</T>
              <T v="caption" color={INK.ok} numberOfLines={1}>{`${money(it.actualMinor)} / ${money(it.limitMinor)}`}</T>
            </View>
            <LevelBadge item={it} />
          </View>
          <ProgressBar pct={it.pct} color={BAR[it.level]} />
          {it.hasFxNote && <T v="caption" color="inkTertiary">{t('budget.fx_note')}</T>}
        </Pressable>
      ))}
    </Card>
  );
}
