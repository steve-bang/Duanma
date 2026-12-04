/**
 * Mục đích: nhập tỷ giá thủ công cho từng ngoại tệ (về tiền tệ gốc); hiển thị tỷ giá hiện tại và ngày hiệu lực.
 * Quy tắc: CUR-BR-003 (nhập tay giữ đến khi đổi), CUR-BR-007 (thiếu tỷ giá → không cộng vào tổng).
 * Phụ thuộc: LedgerService.setManualRate, logic/rateInput, useData, ui.
 */
import { findRate } from '@pfm/domain';
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { formatDate, localToday } from '@/logic/format';
import { formatRate, parseRateInput } from '@/logic/rateInput';
import { Button, Card, Field, Screen, StateView, T } from '@/components/ui';
import { ErrorNote, useActionError } from '@/components/actionError';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function Rates() {
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const guard = useActionError();
  const [text, setText] = useState<Record<string, string>>({});
  const [err, setErr] = useState<Record<string, string | undefined>>({});
  const foreign = cfg.currencies.filter((c) => c.code !== cfg.baseCurrency);
  const save = (code: string) => {
    const r = parseRateInput(text[code] ?? '');
    setErr({ ...err, [code]: r ? undefined : 'error.rate_invalid' });
    if (!r) return;
    if (!guard.run(() => ledger?.setManualRate(code, r))) return;
    setText({ ...text, [code]: '' });
    bump();
    Alert.alert(t('rates.saved'));
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">{t('rates.title')}</T>
      <T v="secondary" color="inkSecondary">{t('rates.help')}</T>
      <ErrorNote error={guard.error} />
      <StateView state={state} onRetry={reload}>
        {(d) =>
          foreign.length === 0 ? (
            <T color="inkSecondary">{t('rates.empty')}</T>
          ) : (
            <>
              {foreign.map((c) => {
                const cur = findRate(d.rates, c.code, cfg.baseCurrency, localToday(new Date()));
                return (
                  <Card key={c.code} style={{ gap: 8 }}>
                    <T v="cardTitle">{`1 ${c.code} → ${cfg.baseCurrency}`}</T>
                    <T v="secondary" color={cur ? 'inkSecondary' : 'warning'}>
                      {cur ? `${t('rates.current')}: ${formatRate(cur.rate)} (${formatDate(cur.asOf)})` : t('rates.none')}
                    </T>
                    <Field
                      label={`${c.code} → ${cfg.baseCurrency}`}
                      value={text[c.code] ?? ''}
                      onChangeText={(v) => setText({ ...text, [c.code]: v })}
                      keyboardType="decimal-pad"
                      error={err[c.code]}
                    />
                    <Button label={t('common.save')} onPress={() => save(c.code)} />
                  </Card>
                );
              })}
            </>
          )
        }
      </StateView>
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
