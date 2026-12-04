/**
 * Mục đích: sửa tài khoản (tên, cho phép số dư âm) và điều chỉnh số dư bằng bản ghi Adjustment có lý do.
 * Quy tắc: ACC-BR-011/012 (điều chỉnh có lý do, lịch sử giữ nguyên), không tắt "cho phép âm" khi đang âm.
 * Phụ thuộc: useData, LedgerService, ui.
 */
import { t, hasKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Switch, View } from 'react-native';
import { allBalances, DomainError } from '@pfm/domain';
import { domainErrorKey } from '@/logic/authErrors';
import { amountToText, formatMoney, parseAmountInput, parseSignedAmountInput } from '@/logic/format';
import { Button, Card, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function EditAccount() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [name, setName] = useState<string>();
  const [opening, setOpening] = useState<string>();
  const [neg, setNeg] = useState<boolean>();
  const [target, setTarget] = useState('');
  const [reason, setReason] = useState('');
  const [err, setErr] = useState<string>();
  const [info, setInfo] = useState<string>();
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('account.edit')}
      </T>
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const a = d.accounts.find((x) => x.id === id);
          if (!a) return <T>{t('error.account_missing')}</T>;
          const bal = allBalances(d.accounts, d.txns).get(a.id) ?? 0;
          const exp = cfg.currencies.find((c) => c.code === a.currency)?.exponent ?? 0;
          const guard = (f: () => void) => {
            try {
              f();
              setErr(undefined);
              bump();
            } catch (e) {
              setErr(domainErrorKey(e, hasKey));
            }
          };
          return (
            <>
              <Field label={t('account.name')} value={name ?? a.name} onChangeText={setName} maxLength={cfg.nameMaxLength} />
              {ledger?.accountHasTxns(a.id) ? (
                <T v="secondary" color="inkSecondary">
                  {t('account.opening.locked')}
                </T>
              ) : (
                <Field
                  label={t('account.opening')}
                  value={opening ?? amountToText(a.openingMinor, exp)}
                  onChangeText={setOpening}
                  keyboardType="decimal-pad"
                />
              )}
              <View
                style={{ flexDirection: 'row', justifyContent: 'space-between', minHeight: 44, alignItems: 'center' }}
              >
                <T>{t('account.allow_negative')}</T>
                <Switch
                  accessibilityLabel={t('account.allow_negative')}
                  value={neg ?? a.allowNegative}
                  onValueChange={setNeg}
                />
              </View>
              <Button
                label={t('common.save')}
                onPress={() =>
                  guard(() => {
                    const op = opening === undefined ? undefined : parseAmountInput(opening, exp);
                    if (op === null) throw new DomainError('amount_negative');
                    ledger?.editAccount(a.id, {
                      name: name ?? a.name,
                      allowNegative: neg ?? a.allowNegative,
                      openingMinor: op,
                    });
                    router.back();
                  })
                }
              />
              <Card style={{ gap: 8 }}>
                <T v="sectionTitle" accessibilityRole="header">
                  {t('account.adjust')}
                </T>
                <T v="secondary" color="inkSecondary">
                  {formatMoney(bal, a.currency, cfg, hide)}
                </T>
                <Field
                  label={t('account.adjust.target')}
                  value={target}
                  onChangeText={setTarget}
                  keyboardType="decimal-pad"
                />
                <Field label={t('account.adjust.reason')} value={reason} onChangeText={setReason} />
                <Button
                  kind="secondary"
                  label={t('account.adjust.apply')}
                  onPress={() => {
                    const v = (neg ?? a.allowNegative)
                      ? parseSignedAmountInput(target, exp)
                      : parseAmountInput(target, exp);
                    if (v === null) return setErr('error.amount_negative');
                    if (!reason.trim()) return setErr('account.adjust.reason_required');
                    guard(() => {
                      const r = ledger?.adjustBalance(a.id, v, reason.trim());
                      setInfo(r ? undefined : t('account.adjust.same'));
                      setTarget('');
                      setReason('');
                    });
                  }}
                />
                {info && <T v="secondary">{info}</T>}
              </Card>
              {err && (
                <T v="secondary" color="error" accessibilityLiveRegion="polite">
                  {err.includes('.') && hasKey(err) ? t(err) : err}
                </T>
              )}
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
