/** Mục đích: tạo tài khoản (tên, loại, số dư ban đầu >= 0, cho phép âm). Quy tắc: ACC-BR-001..005; tiền tệ gốc từ cấu hình. */
import { t } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { hasKey } from '@pfm/i18n';
import { domainErrorKey } from '@/logic/authErrors';
import { parseAmountInput, parseSignedAmountInput } from '@/logic/format';
import { Button, Card, Choice, Field, PageHeader, Screen, T } from '@/components/ui';
import { AccountTile } from '@/components/accountIcon';
import { useTheme } from '@/theme';
import { useRuntime } from '@/runtime/AppRuntime';

export default function NewAccount() {
  const th = useTheme();
  const router = useRouter();
  const { cfg, ledger, bump } = useRuntime();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'cash' | 'bank' | 'ewallet'>('cash');
  const [opening, setOpening] = useState('0');
  const [neg, setNeg] = useState(false);
  const [err, setErr] = useState<string>();
  const [currency, setCurrency] = useState(cfg.baseCurrency);
  const exp = cfg.currencies.find((c) => c.code === currency)?.exponent ?? 0;
  /** Lỗi tên (trống/trùng) hiện dưới ô tên; lỗi số tiền hiện dưới ô số dư. */
  const nameErr = err === 'account.error.name' || err === 'error.duplicate_name';
  const save = () => {
    const amount = neg ? parseSignedAmountInput(opening, exp) : parseAmountInput(opening, exp);
    if (amount === null) return setErr('error.amount_format');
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
      <PageHeader title={t('account.new')} onBack={() => router.back()} />
      <T v="label">{t('account.kind_label')}</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: th.s.ssm }}>
        {(['bank', 'cash', 'ewallet'] as const).map((k) => {
          const on = k === kind;
          return (
            <Pressable
              key={k}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={t(`account.kind.${k}`)}
              onPress={() => setKind(k)}
              style={{
                flex: 1,
                minHeight: 88,
                alignItems: 'center',
                justifyContent: 'center',
                gap: th.s.ssm,
                borderRadius: th.r.md,
                borderWidth: on ? 2 : 1,
                borderColor: on ? th.c.primary : th.c.borderControl,
                backgroundColor: on ? th.c.primaryTint : th.c.surface,
              }}
            >
              <AccountTile kind={k} size={32} />
              <T v="secondary" color={on ? 'primary' : 'ink'}>
                {t(`account.kind.${k}`)}
              </T>
            </Pressable>
          );
        })}
      </View>
      <Field
        label={t('account.name')}
        value={name}
        onChangeText={(v) => {
          setName(v);
          setErr(undefined);
        }}
        maxLength={cfg.nameMaxLength}
        error={nameErr ? err : undefined}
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
        help={neg ? t('account.opening.negative_hint') : t('account.opening.help')}
        error={nameErr ? undefined : err}
      />
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12, minHeight: 64 }}>
        <View style={{ flex: 1 }}>
          <T>{t('account.allow_negative')}</T>
          <T v="caption" color="inkTertiary">
            {t('account.allow_negative.hint')}
          </T>
        </View>
        <Switch
          accessibilityLabel={t('account.allow_negative')}
          value={neg}
          onValueChange={setNeg}
        />
      </Card>
      <Button label={t('account.create')} onPress={save} />
    </Screen>
  );
}
