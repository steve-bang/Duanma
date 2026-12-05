/**
 * Mục đích: chế độ xem Cá nhân / Gia đình trên Trang chủ — chip chế độ + sheet chọn (FAM-08) và dashboard gia đình (FAM-09).
 * Quy tắc: FAM-BR-005 (chế độ hiện tại luôn hiện ở đầu màn hình), FAM-BR-004 (chỉ dữ liệu được chia sẻ), FAM-BR-010.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Check, ChevronDown, ChevronRight, Clock, User, Users, Wallet } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { BarRow } from '@/components/familyUi';
import { pctOf } from '@/logic/familyForm';
import { formatMoney, localToday } from '@/logic/format';
import { Button, Card, MoneyText, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { setViewMode, useViewMode, type ViewMode } from '@/runtime/viewModePref';
import { MIN_TOUCH, useTheme } from '@/theme';

/** Chip "Cá nhân" / "Gia đình · Tên nhóm" mở sheet chọn chế độ; chỉ hiện khi người dùng thuộc một nhóm. */
export function ViewModeChip({ groupName }: { groupName: string }) {
  const th = useTheme();
  const mode = useViewMode();
  const [open, setOpen] = useState(false);
  const label = mode === 'family' ? tf('family.mode.family', { name: groupName }) : t('family.mode.personal');
  const opt = (m: ViewMode, icon: React.ReactNode, title: string, hint: string) => {
    const on = mode === m;
    return (
      <Pressable
        key={m}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${title}, ${hint}`}
        onPress={() => {
          void setViewMode(m);
          setOpen(false);
        }}
        style={{ minHeight: MIN_TOUCH + 12, flexDirection: 'row', alignItems: 'center', gap: th.s.s12, padding: th.s.smd, borderRadius: th.r.md, backgroundColor: on ? th.c.primaryTint : th.c.surface, borderWidth: on ? 2 : 1, borderColor: on ? th.c.primary : th.c.borderControl }}
      >
        {icon}
        <View style={{ flex: 1 }}>
          <T color={on ? 'primary' : 'ink'}>{title}</T>
          <T v="caption" color="inkSecondary">
            {hint}
          </T>
        </View>
        {on && <Check size={20} color={th.c.primary} />}
      </Pressable>
    );
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('family.mode.title')}: ${label}`}
        onPress={() => setOpen(true)}
        style={{ alignSelf: 'flex-start', minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: th.s.sxs, paddingHorizontal: th.s.smd, borderRadius: th.r.pill, borderWidth: 1, borderColor: th.c.primary, backgroundColor: th.c.primaryTint }}
      >
        {mode === 'family' ? <Users size={16} color={th.c.primary} /> : <User size={16} color={th.c.primary} />}
        <T v="secondary" color="primary">
          {label}
        </T>
        <ChevronDown size={16} color={th.c.primary} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable accessibilityLabel={t('common.cancel')} onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        <View accessibilityViewIsModal style={{ backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg, padding: th.s.s20, gap: th.s.smd }}>
          <T v="sectionTitle" accessibilityRole="header">
            {t('family.mode.title')}
          </T>
          <View accessibilityRole="radiogroup" style={{ gap: th.s.ssm }}>
            {opt('personal', <User size={20} color={th.c.inkSecondary} />, t('family.mode.personal'), t('family.mode.personal_hint'))}
            {opt('family', <Users size={20} color={th.c.primary} />, tf('family.mode.family', { name: groupName }), t('family.mode.family_hint'))}
          </View>
          <T v="caption" color="inkTertiary">
            {t('family.mode.note')}
          </T>
          <Button label={t('family.mode.done')} onPress={() => setOpen(false)} />
        </View>
      </Modal>
    </>
  );
}

/** Dashboard gia đình (FAM-09): số dư chung, thu/chi tháng, chi theo thành viên, lối vào hoạt động và ngân sách. */
export function FamilyHome() {
  const th = useTheme();
  const router = useRouter();
  const { cfg, family } = useRuntime();
  const hide = useHideBalances();
  const v = family?.view() ?? null;
  if (!v) return null;
  const month = localToday(new Date()).slice(0, 7);
  const d = family?.dashboard(month);
  const b = family?.budget(month);
  if (!d || !b) return null;
  const m = (x: number) => formatMoney(x, d.currency, cfg, hide);
  const topSpend = Math.max(1, ...d.byMember.map((x) => x.expenseMinor));
  const latest = d.latest;
  const idx = (id: string) => v.members.findIndex((x) => x.userId === id);
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('tab.home')}
      </T>
      <ViewModeChip groupName={v.group.name} />
      <Card style={{ gap: th.s.sxs }}>
        <T v="label" color="inkSecondary">
          {t('family.dash.balance')}
        </T>
        <MoneyText v="amountLg" text={m(d.balanceMinor)} />
        {d.notes.map((n) => (
          <T key={n.currency} v="caption" color="warning">
            {tf('family.fx_note', { cur: n.currency })}
          </T>
        ))}
        {family?.sharedOverview().length === 0 && (
          <T v="caption" color="inkTertiary">
            {t('family.dash.empty')}
          </T>
        )}
      </Card>
      <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
        <Card style={{ flex: 1, gap: th.s.sxs }}>
          <T v="caption" color="inkSecondary">
            {t('family.dash.income')}
          </T>
          <MoneyText kind="income" text={`+${m(d.incomeMinor)}`} />
        </Card>
        <Card style={{ flex: 1, gap: th.s.sxs }}>
          <T v="caption" color="inkSecondary">
            {t('family.dash.expense')}
          </T>
          <MoneyText kind="expense" text={`−${m(d.expenseMinor)}`} />
        </Card>
      </View>
      <Card style={{ padding: 0 }}>
        {d.byMember.map((x, k) => (
          <View key={x.userId} style={{ borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
            <BarRow label={x.name} amount={m(x.expenseMinor)} pct={pctOf(x.expenseMinor, topSpend)} tone={(['primary', 'income', 'warning', 'transfer'] as const)[idx(x.userId) % 4]} />
          </View>
        ))}
      </Card>
      <Card style={{ padding: 0 }}>
        {[
          { icon: Clock, title: t('family.activity.title'), sub: latest ? tf('family.dash.activity_sub', { who: latest.ownerName, amount: formatMoney(Math.abs(latest.effectMinor), latest.currency, cfg, hide) }) : t('family.activity.empty'), to: '/family/activity' },
          { icon: Wallet, title: t('family.budget.title'), sub: b.limitMinor === null ? t('family.dash.budget_none') : tf('family.dash.budget_sub', { pct: pctOf(b.spentMinor, b.limitMinor) }), to: '/family/budget' },
        ].map((r, k) => (
          <Pressable
            key={r.to}
            accessibilityRole="button"
            accessibilityLabel={`${r.title}, ${r.sub}`}
            onPress={() => router.push(r.to as never)}
            style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: th.s.s12, paddingHorizontal: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}
          >
            <r.icon size={22} color={th.c.inkSecondary} />
            <View style={{ flex: 1, paddingVertical: th.s.ssm }}>
              <T>{r.title}</T>
              <T v="caption" color="inkTertiary" numberOfLines={1}>
                {r.sub}
              </T>
            </View>
            <ChevronRight size={18} color={th.c.inkTertiary} />
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}
