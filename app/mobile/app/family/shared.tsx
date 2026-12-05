/**
 * Mục đích: Tài khoản chung (FAM-06) và chọn tài khoản để chia sẻ (FAM-07).
 * Quy tắc: FAM-BR-004 (chỉ tài khoản được chọn hiện với nhóm), FAM-BR-008 (chỉ chủ tài khoản hoặc chủ nhóm dừng chia sẻ), FAM-BR-009.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { accountBalance, can } from '@pfm/domain';
import { useRouter } from 'expo-router';
import { Landmark, Plus } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { familyActions, slotsLeft } from '@/logic/familyVm';
import { formatMoney } from '@/logic/format';
import { Button, Card, Checkbox, IconButton, MoneyText, PageHeader, Screen, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useHideBalances } from '@/runtime/privacyPref';
import { useTheme } from '@/theme';

export default function FamilyShared() {
  const router = useRouter();
  const th = useTheme();
  const { cfg, family, bump } = useRuntime();
  const { state } = useData();
  const hide = useHideBalances();
  const [picker, setPicker] = useState(false);
  const [pick, setPick] = useState<string[]>([]);
  const [err, setErr] = useState<MessageKey>();
  const v = family?.view() ?? null;
  if (!v) return null;
  const items = family?.sharedOverview() ?? [];
  const act = familyActions(v.myRole, slotsLeft(cfg, v.members.length, 0), cfg);
  const total = items.filter((i) => i.currency === cfg.baseCurrency).reduce((s, i) => s + i.balanceMinor, 0);
  const data = state.kind === 'ready' ? state.data : null;
  const mine = data ? data.accounts.filter((a) => !a.archived) : [];
  const open = () => {
    setPick(items.filter((i) => i.isMine).map((i) => i.accountId));
    setPicker(true);
  };
  const save = () => {
    try {
      family?.setSharedAccounts(pick);
      setErr(undefined);
      setPicker(false);
      bump();
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
    }
  };
  const stop = (id: string) => {
    try {
      family?.setAccountShared(id, false);
      bump();
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
    }
  };
  return (
    <Screen>
      <PageHeader
        title={t('family.shared.title')}
        onBack={() => router.back()}
        right={
          <IconButton label={t('family.shared.more')} onPress={open}>
            <Plus size={22} color={th.c.ink} />
          </IconButton>
        }
      />
      <Card style={{ gap: th.s.sxs }}>
        <T v="label" color="inkSecondary">
          {t('family.shared.total')}
        </T>
        <MoneyText v="amountLg" text={formatMoney(total, cfg.baseCurrency, cfg, hide)} />
      </Card>
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      {items.length === 0 ? (
        <T color="inkSecondary">{t('family.shared.empty')}</T>
      ) : (
        <Card style={{ padding: 0 }}>
          {items.map((i, k) => (
            <View key={i.accountId} style={{ gap: th.s.ssm, padding: th.s.smd, borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12 }}>
                <View style={{ width: 40, height: 40, borderRadius: th.r.md, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                  <Landmark size={20} color={th.c.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{i.name}</T>
                  <T v="caption" color="inkTertiary">
                    {i.isMine ? t('family.shared.by_you') : tf('family.shared.by', { name: i.ownerName })}
                  </T>
                  <T v="caption" color="inkTertiary">
                    {tf('family.shared.viewers', { n: i.viewers })}
                  </T>
                </View>
                <MoneyText text={formatMoney(i.balanceMinor, i.currency, cfg, hide)} />
              </View>
              {!i.isMine && can(v.myRole, 'create_txn', cfg) && (
                <Button kind="secondary" label={t('family.txn.add')} onPress={() => router.push({ pathname: '/family/txn-new', params: { accountId: i.accountId } })} />
              )}
              {!i.isMine && act.stopSharingOthers.enabled && (
                <Button kind="secondary" label={t('family.unshare')} onPress={() => stop(i.accountId)} />
              )}
            </View>
          ))}
        </Card>
      )}
      <T v="caption" color="inkTertiary">
        {t('family.shared.note')}
      </T>
      <Button kind="secondary" label={t('family.shared.more')} onPress={open} />

      <Modal visible={picker} transparent animationType="slide" onRequestClose={() => setPicker(false)}>
        <Pressable accessibilityLabel={t('common.cancel')} onPress={() => setPicker(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        <View accessibilityViewIsModal style={{ backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg, padding: th.s.s20, gap: th.s.smd }}>
          <T v="sectionTitle" accessibilityRole="header">
            {t('family.picker.title')}
          </T>
          {mine.map((a) => {
            const on = pick.includes(a.id);
            const was = items.some((i) => i.isMine && i.accountId === a.id);
            return (
              <Checkbox key={a.id} checked={on} label={a.name} onChange={(c) => setPick(c ? [...pick, a.id] : pick.filter((x) => x !== a.id))}>
                <T>{a.name}</T>
                <T v="caption" color="inkTertiary">
                  {formatMoney(accountBalance(a, data!.txns), a.currency, cfg, hide)}
                  {was ? ` · ${t('family.picker.sharing')}` : ''}
                </T>
              </Checkbox>
            );
          })}
          <T v="caption" color="inkTertiary">
            {t('family.picker.note')}
          </T>
          <Button label={t('family.picker.save')} onPress={save} />
        </View>
      </Modal>
    </Screen>
  );
}
