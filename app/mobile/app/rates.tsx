/**
 * Mục đích: nhập tỷ giá thủ công cho từng ngoại tệ (về tiền tệ gốc); hiển thị tỷ giá hiện tại và ngày hiệu lực.
 * Quy tắc: CUR-BR-003 (nhập tay giữ đến khi đổi), CUR-BR-007 (thiếu tỷ giá → không cộng vào tổng).
 * Phụ thuộc: LedgerService.setManualRate, logic/rateInput, useData, ui.
 */
import { diffDays, findRate } from '@pfm/domain';
import { t, tf } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { formatDate, localToday } from '@/logic/format';
import { formatRate, parseRateInput, rateStatus, suspiciousRateChange } from '@/logic/rateInput';
import { View } from 'react-native';
import { StatusTag } from '@/components/statusTag';
import { Button, Card, Field, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useTheme } from '@/theme';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Rates() {
  const router = useRouter();
  const th = useTheme();
  const [open, setOpen] = useState<string>();
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [text, setText] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string | undefined>>({});
  const foreign = cfg.currencies.filter((c) => c.code !== cfg.baseCurrency);
  const save = (code: string, rates: Parameters<typeof findRate>[0]) => {
    const r = parseRateInput(text[code] ?? '');
    setErr({ ...err, [code]: r ? undefined : 'error.rate_invalid' });
    if (!r) return;
    const commit = () => {
      if (!guard.run(() => ledger?.setManualRate(code, r))) return;
      setText({ ...text, [code]: '' });
      setOpen(undefined);
      bump();
      Alert.alert(t('rates.saved'));
    };
    // Lệch lớn so với tỷ giá hiện tại: hỏi lại để bắt lỗi gõ nhầm (ngưỡng theo cấu hình).
    const prev = findRate(rates, code, cfg.baseCurrency, localToday(new Date()));
    if (suspiciousRateChange(prev?.rate, r, cfg.fxSuspiciousChangePct)) {
      Alert.alert(
        tf('rates.suspicious', { pct: cfg.fxSuspiciousChangePct, cur: formatRate(prev!.rate) }),
        undefined,
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('common.save'), onPress: commit },
        ],
      );
      return;
    }
    commit();
  };
  const today = localToday(new Date());
  const base = cfg.currencies.find((c) => c.code === cfg.baseCurrency);
  return (
    <Screen>
      <PageHeader title={t('rates.title')} onBack={() => router.back()} />
      <Card style={{ gap: 2 }}>
        <T v="caption" color="inkTertiary">{t('rates.base_title')}</T>
        <T v="cardTitle">{`${cfg.baseCurrency} · ${base?.name ?? ''}`}</T>
        <T v="caption" color="inkSecondary">{t('rates.base_note')}</T>
      </Card>
      <ErrorNote error={guard.error} />
      <StateView state={state} onRetry={reload}>
        {(d) =>
          foreign.length === 0 ? (
            <T color="inkSecondary">{t('rates.empty')}</T>
          ) : (
            <Card style={{ padding: 0 }}>
              {foreign.map((c, k) => {
                const cur = findRate(d.rates, c.code, cfg.baseCurrency, today);
                const age = cur ? diffDays(cur.asOf, today) : 0;
                const st = rateStatus(cur, age, cfg.fxStaleAfterDays);
                const isOpen = open === c.code;
                return (
                  <View key={c.code} style={{ borderTopWidth: k === 0 ? 0 : 1, borderTopColor: th.c.hairline, padding: th.s.smd, gap: th.s.ssm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12 }}>
                      <View style={{ width: 44, height: 44, borderRadius: th.r.sm, backgroundColor: th.c.primaryTint, alignItems: 'center', justifyContent: 'center' }}>
                        <T v="secondary" color="primary" style={{ fontWeight: '700' }}>{c.code}</T>
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <T>{cur ? `1 ${c.code} = ${formatRate(cur.rate)} ${base?.symbol ?? cfg.baseCurrency}` : `1 ${c.code} → ${cfg.baseCurrency}`}</T>
                        <T v="caption" color={cur ? 'inkSecondary' : 'warning'}>
                          {cur ? tf(cur.source === 'manual' ? 'rates.sub.manual' : 'rates.sub.auto', { date: formatDate(cur.asOf) }) : t('rates.none')}
                        </T>
                      </View>
                      <StatusTag
                        tone={st.kind === 'new' ? 'success' : st.kind === 'stale' || st.kind === 'none' ? 'warning' : 'info'}
                        text={st.kind === 'new' ? t('rates.tag.new') : st.kind === 'stale' ? tf('rates.tag.stale', { n: st.days }) : st.kind === 'manual' ? t('rates.tag.manual') : t('rates.tag.none')}
                      />
                    </View>
                    {st.kind === 'manual' && st.oldDays !== undefined && (
                      <T v="secondary" color="warning">{tf('rates.manual_old', { n: st.oldDays })}</T>
                    )}
                    {isOpen ? (
                      <>
                        <Field
                          label={`${c.code} → ${cfg.baseCurrency}`}
                          value={text[c.code] ?? ''}
                          onChangeText={(v) => setText({ ...text, [c.code]: v })}
                          keyboardType="decimal-pad"
                          error={err[c.code]}
                        />
                        <View style={{ flexDirection: 'row', gap: th.s.ssm }}>
                          <View style={{ flex: 1 }}>
                            <Button label={t('common.save')} onPress={() => save(c.code, d.rates)} />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Button kind="secondary" label={t('rates.edit.close')} onPress={() => setOpen(undefined)} />
                          </View>
                        </View>
                      </>
                    ) : (
                      <Button kind="secondary" label={t('rates.edit')} onPress={() => setOpen(c.code)} />
                    )}
                  </View>
                );
              })}
            </Card>
          )
        }
      </StateView>
      <T v="caption" color="inkTertiary">{t('rates.help')}</T>
    </Screen>
  );
}
