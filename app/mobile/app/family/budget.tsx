/**
 * Mục đích: Ngân sách gia đình (FAM-12) — hạn mức chung do Chủ nhóm đặt, đã dùng trong tháng, chi theo danh mục.
 * Quy tắc: FAM-BR-010 (chỉ vai trò có quyền quản lý sửa; thành viên chỉ xem). Chỉ tính tài khoản chung bằng tiền tệ gốc.
 */
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { Info, Pencil } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { BarRow } from '@/components/familyUi';
import { limitLevel, pctOf } from '@/logic/familyForm';
import { formatMoney, localToday } from '@/logic/format';
import { Button, Card, IconButton, MoneyText, PageHeader, ProgressBar, Screen, T } from '@/components/ui';
import { can } from '@pfm/domain';
import { useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function FamilyBudget() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, family } = useRuntime();
  const hide = useHideBalances();
  const v = family?.view() ?? null;
  if (!v) return null;
  const month = localToday(new Date()).slice(0, 7);
  const b = family?.budget(month);
  if (!b) return null;
  const canEdit = can(v.myRole, 'manage_shared_budget', cfg);
  const pct = pctOf(b.spentMinor, b.limitMinor);
  const m = (x: number) => formatMoney(x, b.currency, cfg, hide);
  return (
    <Screen>
      <PageHeader
        title={t('family.budget.title')}
        onBack={() => router.back()}
        right={
          canEdit ? (
            <IconButton label={t('family.budget.set')} onPress={() => router.push('/family/budget-edit')}>
              <Pencil size={20} color={th.c.ink} />
            </IconButton>
          ) : undefined
        }
      />
      <Card style={{ gap: th.s.ssm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="label" color="inkSecondary">
            {tf('family.budget.used', { month: Number(month.slice(5)) })}
          </T>
          {b.limitMinor !== null && (
            <T v="label" color={pct > 100 ? 'error' : 'ink'}>
              {`${pct}%`}
            </T>
          )}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: th.s.ssm, flexWrap: 'wrap' }}>
          <MoneyText v="amountLg" text={m(b.spentMinor)} />
          {b.limitMinor !== null && (
            <T v="secondary" color="inkTertiary">
              {`/ ${m(b.limitMinor)}`}
            </T>
          )}
        </View>
        {b.limitMinor !== null ? <ProgressBar pct={Math.min(100, pct)} color={pct > 100 ? 'error' : 'primary'} /> : <T v="secondary" color="inkSecondary">{t('family.budget.none')}</T>}
      </Card>
      {b.limitMinor === null && canEdit && <Button label={t('family.budget.set')} onPress={() => router.push('/family/budget-edit')} />}
      {b.byCategory.length > 0 && (
        <Card style={{ padding: 0 }}>
          {b.byCategory.map((c, k) => {
            const lv = c.limitMinor === undefined ? 'ok' : limitLevel(c.spentMinor, c.limitMinor, cfg.budgetWarnThresholds);
            return (
              <View key={c.name || '-'} style={{ borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
                <BarRow
                  label={c.name || t('txn.type.refund')}
                  amount={c.limitMinor === undefined ? m(c.spentMinor) : tf('family.budget.cat_line', { spent: m(c.spentMinor), limit: m(c.limitMinor) })}
                  pct={c.limitMinor === undefined ? pctOf(c.spentMinor, b.spentMinor) : pctOf(c.spentMinor, c.limitMinor)}
                  tone={lv === 'over' ? 'error' : lv === 'near' ? 'warning' : 'primary'}
                />
                {lv !== 'ok' && (
                  <View style={{ paddingHorizontal: th.s.smd, paddingBottom: th.s.ssm }}>
                    <T v="caption" color={lv === 'over' ? 'error' : 'warning'}>
                      {t(lv === 'over' ? 'family.budget.cat_over' : 'family.budget.cat_near')}
                    </T>
                  </View>
                )}
              </View>
            );
          })}
        </Card>
      )}
      <Card style={{ flexDirection: 'row', gap: th.s.ssm, backgroundColor: th.c.primaryTint, borderColor: th.c.primary }}>
        <Info size={18} color={th.c.primary} />
        <T v="secondary" color="primary" style={{ flex: 1 }}>
          {t('family.budget.owner_note')}
        </T>
      </Card>
      {b.notes.map((n) => (
        <T key={n.currency} v="caption" color="warning">
          {tf('family.fx_note', { cur: n.currency })}
        </T>
      ))}
    </Screen>
  );
}
