/**
 * Mục đích: chi tiết tài sản — giá trị hiện tại, định giá lại (có lịch sử), lưu trữ/khôi phục (nêu tác động Tài sản ròng).
 * Quy tắc: AST-BR-005/006/007/010, NW-BR-011.
 * Phụ thuộc: logic/wealthForm, logic/wealthVm, WealthService, useData, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { codeLabel } from '@/logic/labels';
import { validateRevalueForm } from '@/logic/wealthForm';
import { valuationHistory } from '@/logic/wealthVm';
import { Button, Card, Field, MoneyText, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function AssetDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, wealth, bump } = useRuntime();
  const hide = useHideBalances();
  const { state, reload } = useData();
  const [value, setValue] = useState('');
  const [date, setDate] = useState(formatDate(localToday(new Date())));
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'value' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const shown = state.kind === 'ready' && !state.data.assets.some((a) => a.id === id) ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <StateView state={shown} onRetry={reload} empty={{ title: t('asset.empty'), body: '' }}>
        {(d) => {
          const a = d.assets.find((x) => x.id === id)!;
          const m = (v: number) => formatMoney(v, a.currency, cfg, hide);
          const history = valuationHistory(d.assetValuations.filter((v) => v.assetId === a.id));
          /** Xác nhận rồi hủy một bản ghi lịch sử; lỗi nghiệp vụ hiện thành thông báo. */
          const confirmVoid = (f: () => void) =>
            Alert.alert(t('history.void_confirm'), undefined, [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('history.void'),
                style: 'destructive',
                onPress: () => {
                  try {
                    f();
                    setFail(undefined);
                    bump();
                  } catch (e) {
                    setFail(domainErrorKey(e, hasKey));
                  }
                },
              },
            ]);
          const revalue = () => {
            const r = validateRevalueForm({ valueText: value, dateText: date, note, currency: a.currency }, cfg);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              wealth?.revalue(a.id, r.valueMinor, r.asOf, r.note);
              setValue('');
              setNote('');
              setFail(undefined);
              bump();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const toggle = () => {
            const run = () => {
              try {
                wealth?.setAssetOwned(a.id, !a.owned);
                setFail(undefined);
                bump();
              } catch (e) {
                setFail(domainErrorKey(e, hasKey));
              }
            };
            if (!a.owned) return run();
            Alert.alert(t('asset.archive.confirm'), `−${m(a.valueMinor)}`, [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('asset.archive'), onPress: run },
            ]);
          };
          return (
            <>
              <T v="pageTitle" accessibilityRole="header">{a.name}</T>
              <Card style={{ gap: th.s.ssm }}>
                <T v="caption" color="inkTertiary">{`${codeLabel('asset.type', a.type)}${a.owned ? '' : ` · ${t('asset.archived')}`}`}</T>
                <T v="label" color="inkSecondary">{t('asset.value')}</T>
                <MoneyText v="amountLg" text={m(a.valueMinor)} />
              </Card>
              {a.owned && (
                <>
                  <T v="sectionTitle">{t('asset.revalue')}</T>
                  <Field label={t('asset.value')} value={value} onChangeText={setValue} keyboardType="decimal-pad" error={errors.value} />
                  <Field label={t('asset.date')} value={date} onChangeText={setDate} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.date} />
                  <Field label={`${t('asset.revalue.note')} (${t('common.optional')})`} value={note} onChangeText={setNote} />
                  {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
                  <Button label={t('asset.revalue')} onPress={revalue} />
                </>
              )}
              <T v="sectionTitle">{t('asset.history')}</T>
              {history.map((h, i) => (
                <Card key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T>{m(h.valueMinor)}</T>
                    <T v="caption" color="inkTertiary">{`${formatDate(h.asOf)} · ${t(`history.${h.kind}`)}${h.note ? ` · ${h.note}` : ''}`}</T>
                  </View>
                  {a.owned && h.kind === 'update' && h.id && (
                    <Button
                      kind="secondary"
                      label={t('history.void')}
                      onPress={() => confirmVoid(() => wealth?.voidValuation(h.id!))}
                    />
                  )}
                </Card>
              ))}
              <Button kind="secondary" label={a.owned ? t('asset.archive') : t('asset.restore')} onPress={toggle} />
            </>
          );
        }}
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
