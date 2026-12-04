/** Mục đích: tạo tài khoản (tên, loại, số dư ban đầu >= 0, cho phép âm). Quy tắc: ACC-BR-001..005; tiền tệ gốc từ cấu hình. */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Switch, View } from 'react-native';
import { hasKey } from '@pfm/i18n';
import { domainErrorKey } from '@/logic/authErrors';
import { parseAmountInput, parseSignedAmountInput } from '@/logic/format';
import { Button, Choice, Field, Screen, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

export default function NewAccount() {
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'cash' | 'bank' | 'ewallet'>('cash');
  const [opening, setOpening] = useState('0');
  const [neg, setNeg] = useState(false);
  const [err, setErr] = useState<string>();
  const [currency, setCurrency] = useState(cfg.baseCurrency);
  const exp = cfg.currencies.find((c) => c.code === currency)?.exponent ?? 0;
  const save = () => {
    const amount = neg ? parseSignedAmountInput(opening, exp) : parseAmountInput(opening, exp);
    if (amount === null) return setErr('error.amount_negative');
    if (!name.trim()) return setErr('account.error.name');
    try {
      ledger?.createAccount({
        name,
        kind,
        currency,
        openingMinor: amount,
        allowNegative: neg,
        openingReason: t('account.opening_reason'),
      });
    } catch (e) {
      return setErr(domainErrorKey(e, hasKey));
    }
    bump();
    router.back();
  };
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('account.new')}
      </T>
      <Field label={t('account.name')} value={name} onChangeText={setName} maxLength={cfg.nameMaxLength} />
      <T v="label">{t('account.kind')}</T>
      <Choice
        value={kind}
        onChange={setKind}
        options={[
          { value: 'cash', label: t('account.kind.cash') },
          { value: 'bank', label: t('account.kind.bank') },
          { value: 'ewallet', label: t('account.kind.ewallet') },
        ]}
      />
      <T v="label">{t('account.currency')}</T>
      <Choice
        value={currency}
        onChange={setCurrency}
        options={cfg.currencies.map((c) => ({ value: c.code, label: c.code }))}
      />
      <Field
        label={t('account.opening')}
        value={opening}
        onChangeText={setOpening}
        keyboardType="decimal-pad"
        help={neg ? t('account.opening.negative_hint') : undefined}
        error={err}
      />
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          minHeight: 44,
        }}
      >
        <T>{t('account.allow_negative')}</T>
        <Switch
          accessibilityLabel={t('account.allow_negative')}
          value={neg}
          onValueChange={setNeg}
        />
      </View>
      <Button label={t('common.save')} onPress={save} />
      <Button kind="secondary" label={t('common.cancel')} onPress={() => router.back()} />
    </Screen>
  );
}
