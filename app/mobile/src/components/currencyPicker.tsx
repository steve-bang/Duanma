/**
 * Mục đích: ô chọn tiền tệ (CUR-01) — bấm mở bảng đáy có ô tìm theo mã/tên, tiền tệ gốc đứng đầu, dấu chọn.
 * Quy tắc: CUR-BR-001 (danh sách lấy từ cấu hình). Phụ thuộc: logic/currencyPick, ui, AppRuntime.
 */
import { t } from '@pfm/i18n';
import { Check, ChevronRight, Globe, Search } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { filterCurrencies } from '@/logic/currencyPick';
import { Field, T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

function SymbolBadge({ symbol, on }: { symbol: string; on?: boolean }) {
  const th = useTheme();
  return (
    <View style={{ width: 36, height: 36, borderRadius: th.r.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? th.c.surface : th.c.primaryTint }}>
      <T v="secondary" color="primary" style={{ fontWeight: '700' }}>
        {symbol}
      </T>
    </View>
  );
}

export function CurrencyPicker({ value, onChange, label }: { value: string; onChange: (code: string) => void; label?: string }) {
  const th = useTheme();
  const { cfg } = useRuntime();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const cur = cfg.currencies.find((c) => c.code === value);
  const list = filterCurrencies(cfg.currencies, q, cfg.baseCurrency);
  const close = () => {
    setOpen(false);
    setQ('');
  };
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label ?? t('currency.pick.title')}: ${value} ${cur?.name ?? ''}`}
        onPress={() => setOpen(true)}
        style={{ minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: th.s.s12, paddingHorizontal: th.s.smd, borderWidth: 1, borderColor: th.c.hairline, borderRadius: th.r.md, backgroundColor: th.c.surface }}
      >
        <Globe size={20} color={th.c.inkSecondary} />
        <View style={{ flex: 1 }}>
          <T v="caption" color="inkTertiary">{label ?? t('currency.pick.title')}</T>
          <T>{cur ? `${cur.code} · ${cur.name}` : value}</T>
        </View>
        <ChevronRight size={18} color={th.c.inkTertiary} />
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <Pressable accessibilityLabel={t('currency.pick.close')} onPress={close} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
        <View accessibilityViewIsModal style={{ maxHeight: '85%', backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg }}>
          <ScrollView contentContainerStyle={{ padding: th.s.s20, gap: th.s.ssm }} keyboardShouldPersistTaps="handled">
            <T v="sectionTitle" accessibilityRole="header">{t('currency.pick.title')}</T>
            <View>
              <Field label={t('currency.pick.search')} value={q} onChangeText={setQ} autoCapitalize="none" />
              <View pointerEvents="none" style={{ position: 'absolute', right: th.s.smd, bottom: 16 }}>
                <Search size={18} color={th.c.inkTertiary} />
              </View>
            </View>
            {list.length === 0 && <T color="inkSecondary">{t('currency.pick.empty')}</T>}
            {list.map((c) => {
              const on = c.code === value;
              return (
                <Pressable
                  key={c.code}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${c.code} ${c.name}`}
                  onPress={() => {
                    onChange(c.code);
                    close();
                  }}
                  style={{ minHeight: MIN_TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: th.s.s12, paddingHorizontal: th.s.ssm, borderRadius: th.r.sm, backgroundColor: on ? th.c.primaryTint : 'transparent' }}
                >
                  <SymbolBadge symbol={c.symbol} on={on} />
                  <View style={{ flex: 1 }}>
                    <T color={on ? 'primary' : 'ink'}>{`${c.code} · ${c.name}`}</T>
                    {c.code === cfg.baseCurrency && <T v="caption" color="inkTertiary">{t('currency.pick.base')}</T>}
                  </View>
                  {on && <Check size={20} color={th.c.primary} />}
                </Pressable>
              );
            })}
            <T v="caption" color="inkTertiary">{t('currency.pick.footer')}</T>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
