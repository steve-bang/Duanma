/**
 * Mục đích: chi tiết mục tiêu chung (GOAL-13) — đã tích lũy, đóng góp theo thành viên, thêm/hủy đóng góp.
 * Quy tắc: GOAL-BR-007 / FAM-BR-010; đóng góp chỉ đánh dấu cho mục tiêu, không trừ tiền tài khoản; hủy không xóa cứng.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { can } from '@pfm/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Info, Lock, Pencil } from 'lucide-react-native';
import React, { useState } from 'react';
import { View } from 'react-native';
import { BarRow } from '@/components/familyUi';
import { domainErrorKey } from '@/logic/authErrors';
import { pctOf, validateContribution } from '@/logic/familyForm';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { Button, Card, Field, IconButton, MoneyText, PageHeader, ProgressBar, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function FamilyGoal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, family, bump, userId } = useRuntime();
  const hide = useHideBalances();
  const [form, setForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'amount' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const v = family?.view() ?? null;
  const g = v && id ? family?.goalView(id) : null;
  if (!v || !g) return null;
  const m = (x: number) => formatMoney(x, g.currency, cfg, hide);
  const canAdd = can(v.myRole, 'contribute_shared_goal', cfg);
  const canManage = can(v.myRole, 'manage_shared_budget', cfg);
  const pct = pctOf(g.savedMinor, g.targetMinor);
  const add = () => {
    const r = validateContribution({ amountText: amount, dateText: date }, localToday(new Date()), cfg);
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    try {
      family?.contribute(g.id, r.amountMinor, r.date);
      setAmount('');
      setDate('');
      setForm(false);
      setFail(undefined);
      bump();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  const voidIt = (cid: string) => {
    try {
      family?.voidContribution(cid);
      bump();
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader
        title={g.name}
        onBack={() => router.back()}
        right={
          canManage ? (
            <IconButton label={t('family.goal.edit')} onPress={() => router.push({ pathname: '/family/goal-edit', params: { id: g.id } })}>
              <Pencil size={20} color={th.c.ink} />
            </IconButton>
          ) : undefined
        }
      />
      <Card style={{ gap: th.s.ssm }}>
        <T v="label" color="inkSecondary">
          {t('family.goal.saved')}
        </T>
        <MoneyText v="amountLg" text={m(g.savedMinor)} />
        <T v="caption" color="inkTertiary">
          {tf('family.goal.target_line', { amount: m(g.targetMinor) })}
        </T>
        <ProgressBar pct={Math.min(100, pct)} />
        <T v="label">{`${pct}%`}</T>
      </Card>
      {g.byMember.length > 0 && (
        <Card style={{ padding: 0 }}>
          {g.byMember.map((b, k) => (
            <View key={b.userId} style={{ borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
              <BarRow label={b.name} amount={m(b.savedMinor)} pct={pctOf(b.savedMinor, g.savedMinor)} />
            </View>
          ))}
        </Card>
      )}
      <Card style={{ flexDirection: 'row', gap: th.s.ssm, backgroundColor: th.c.primaryTint, borderColor: th.c.primary }}>
        <Info size={18} color={th.c.primary} />
        <T v="secondary" color="primary" style={{ flex: 1 }}>
          {t('family.goal.note')}
        </T>
      </Card>
      {g.contributions.length > 0 && (
        <>
          <T v="secondary" color="inkSecondary" accessibilityRole="header">
            {t('family.goal.history')}
          </T>
          <Card style={{ padding: 0 }}>
            {g.contributions.map((c, k) => (
              <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, minHeight: 56, paddingHorizontal: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                <View style={{ flex: 1 }}>
                  <T>{c.name}</T>
                  <T v="caption" color="inkTertiary">
                    {formatDate(c.date)}
                  </T>
                </View>
                <MoneyText kind="income" text={`+${m(c.amountMinor)}`} />
                {(c.userId === userId || canManage) && <Button kind="secondary" label={t('family.goal.void')} onPress={() => voidIt(c.id)} />}
              </View>
            ))}
          </Card>
        </>
      )}
      {fail && !form && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(fail)}
        </T>
      )}
      {form && (
        <Card style={{ gap: th.s.ssm }}>
          <Field label={t('family.goal.amount')} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" error={errors.amount} />
          <Field label={`${t('txn.date')} (${t('common.optional')})`} value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.date} />
          {fail && (
            <T v="secondary" color="error" accessibilityLiveRegion="polite">
              {t(fail)}
            </T>
          )}
          <Button label={t('family.goal.contribute')} onPress={add} />
        </Card>
      )}
      {canAdd ? (
        !form && <Button label={t('family.goal.contribute')} onPress={() => setForm(true)} />
      ) : (
        <View style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'center' }}>
          <Lock size={14} color={th.c.inkTertiary} />
          <T v="caption" color="inkTertiary">
            {t('family.reason.no_permission')}
          </T>
        </View>
      )}
    </Screen>
  );
}
