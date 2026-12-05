/**
 * Mục đích: tạo/sửa quy tắc định kỳ (REC-02) — Chi/Thu, tên, số tiền, các dòng chọn (danh mục, tài khoản, lặp lại, bắt đầu, kết thúc),
 * cách ghi khi đến hạn. Lặp lại mở bảng REC-06: tần suất, số kỳ (− +), lưới "vào ngày".
 * Quy tắc: REC-BR-001/002/005/009, ngày DD/MM/YYYY; sửa chỉ áp dụng cho các lần sau.
 * Phụ thuộc: logic/recurringVm, recurringForm, RecurringService, useData, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { parseDate } from '@pfm/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, CalendarOff, Repeat, Tag, Wallet } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { SelectRow } from '@/components/formRows';
import { BottomSheet } from '@/components/sheet';
import { categoryOption } from '@/logic/categoryStyle';
import { domainErrorKey } from '@/logic/authErrors';
import { amountToText, formatDate, localToday, parseDateInput } from '@/logic/format';
import { freqText } from '@/logic/recurringLabel';
import { startForDay } from '@/logic/recurringForm';
import { validateRuleForm, type RuleFormState } from '@/logic/recurringVm';
import { Button, Card, Choice, Field, IconButton, OptionCards, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

const FREQ = ['day', 'week', 'month', 'year'] as const;
type SheetName = 'category' | 'account' | 'repeat' | 'start' | 'end' | null;

export default function RecurringEdit() {
  const { id, name: presetName, kind: presetKind, liabilityId: presetLiability, amountText: presetAmount, start: presetStart } = useLocalSearchParams<{ id?: string; name?: string; kind?: string; liabilityId?: string; amountText?: string; start?: string }>();
  const router = useRouter();
  const th = useTheme();
  const { cfg, recurring, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<RuleFormState>();
  const [sheet, setSheet] = useState<SheetName>(null);
  const [dateText, setDateText] = useState('');
  const [dateErr, setDateErr] = useState<MessageKey>();
  const [errors, setErrors] = useState<Partial<Record<'name' | 'amount' | 'account' | 'category' | 'interval' | 'start' | 'end', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const today = localToday(new Date());
  return (
    <Screen>
      <PageHeader title={id ? t('recurring.edit') : t('recurring.new')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const cur = id ? d.rules.find((r) => r.id === id) : undefined;
          const liabilityId = cur?.liabilityId ?? (presetKind === 'debt' ? presetLiability : undefined);
          const liability = d.liabilities.find((x) => x.id === liabilityId);
          const isDebt = (cur?.kind ?? presetKind) === 'debt';
          const accounts = d.accounts.filter((a) => !a.archived && (!isDebt || !liability || a.currency === liability.currency));
          const exp = cfg.currencies.find((c) => c.code === d.accounts.find((a) => a.id === cur?.accountId)?.currency)?.exponent ?? 0;
          const f: RuleFormState = form ?? {
            name: cur?.name ?? presetName ?? '',
            kind: cur?.kind ?? (presetKind === 'income' ? 'income' : presetKind === 'debt' && liabilityId ? 'debt' : 'expense'),
            liabilityId,
            amountText: cur ? amountToText(cur.amountMinor, exp) : (presetAmount ?? ''),
            accountId: cur?.accountId ?? accounts[0]?.id,
            categoryId: cur?.categoryId,
            frequency: cur?.frequency ?? 'month',
            intervalText: String(cur?.interval ?? 1),
            startText: formatDate(cur?.startDate ?? presetStart ?? today),
            endText: cur?.endDate ? formatDate(cur.endDate) : '',
            mode: cur?.mode ?? cfg.recurring.defaultMode,
          };
          const set = (p: Partial<RuleFormState>) => setForm({ ...f, ...p });
          const cats = d.categories.filter((c) => !c.archived && c.type === (f.kind === 'income' ? 'income' : 'expense'));
          const cat = d.categories.find((c) => c.id === f.categoryId);
          const acc = accounts.find((a) => a.id === f.accountId);
          const currencyCode = acc?.currency ?? cfg.baseCurrency;
          const startIso = parseDateInput(f.startText) ?? '';
          const interval = Math.max(1, Number(f.intervalText) || 1);
          const startDay = startIso ? parseDate(startIso).day : 1;
          const repeatText = freqText({ frequency: f.frequency, interval, startDate: startIso || today }, { t, tf });
          const save = () => {
            const r = validateRuleForm(f, d.accounts, d.categories, cfg);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              if (id) recurring?.updateRule(id, r.input);
              else recurring?.createRule(r.input);
              bump();
              router.back();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          const openDate = (which: 'start' | 'end') => {
            setDateText(which === 'start' ? f.startText : f.endText);
            setDateErr(undefined);
            setSheet(which);
          };
          const applyDate = (which: 'start' | 'end') => {
            const empty = dateText.trim() === '';
            if (!empty && !parseDateInput(dateText)) return setDateErr('error.date_invalid');
            set(which === 'start' ? { startText: dateText } : { endText: empty ? '' : dateText });
            setSheet(null);
          };
          return (
            <>
              {f.kind === 'debt' ? (
                <T color="inkSecondary">{tf('recurring.debt.for', { name: liability?.name ?? '' })}</T>
              ) : (
              <Choice
                label={t('recurring.kind')}
                value={f.kind}
                onChange={(kind) => set({ kind, categoryId: undefined })}
                options={[
                  { value: 'expense', label: t('txn.type.expense') },
                  { value: 'income', label: t('txn.type.income') },
                ]}
              />
              )}
              <Field label={t('recurring.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
              <Field label={`${t('recurring.amount')} (${currencyCode})`} value={f.amountText} onChangeText={(v) => set({ amountText: v })} keyboardType="decimal-pad" error={errors.amount} />
              <Card style={{ padding: 0, overflow: 'hidden' }}>
                <SelectRow first icon={<Tag size={20} color={th.c.inkSecondary} />} label={f.kind === 'debt' ? t('recurring.debt.category_row') : t('recurring.row.category')} value={cat ? cat.name : t('recurring.pick.category')} error={errors.category ? t(errors.category) : cats.length === 0 ? t('recurring.no_category') : undefined} onPress={() => setSheet('category')} />
                <SelectRow icon={<Wallet size={20} color={th.c.inkSecondary} />} label={t('recurring.row.account')} value={acc?.name ?? t('recurring.pick.account')} error={errors.account ? t(errors.account) : undefined} onPress={() => setSheet('account')} />
                <SelectRow icon={<Repeat size={20} color={th.c.inkSecondary} />} label={t('recurring.row.repeat')} value={repeatText} error={errors.interval ? t(errors.interval) : undefined} onPress={() => setSheet('repeat')} />
                <SelectRow icon={<CalendarDays size={20} color={th.c.inkSecondary} />} label={t('recurring.row.start')} value={f.startText} error={errors.start ? t(errors.start) : undefined} onPress={() => openDate('start')} />
                <SelectRow icon={<CalendarOff size={20} color={th.c.inkSecondary} />} label={t('recurring.row.end')} value={f.endText || t('recurring.end_never')} error={errors.end ? t(errors.end) : undefined} onPress={() => openDate('end')} />
              </Card>
              {startIso && startIso < today && !id && <T v="secondary" color="warning">{t('recurring.past_start_warn')}</T>}
              {f.kind === 'debt' ? (
                <T v="caption" color="inkTertiary">{`${t('recurring.debt.amount_hint')} ${t('recurring.debt.mode_note')}`}</T>
              ) : (
              <>
              <T v="label">{t('recurring.when_due')}</T>
              <OptionCards
                label={t('recurring.when_due')}
                value={f.mode}
                onChange={(mode) => set({ mode })}
                options={[
                  { value: 'ask', title: t('recurring.mode.ask'), hint: t('recurring.mode.ask_hint') },
                  { value: 'auto', title: t('recurring.mode.auto'), hint: t('recurring.mode.auto_hint') },
                ]}
              />
              </>
              )}
              {id && <T v="caption" color="inkTertiary">{t('recurring.edit.note')}</T>}
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              <Button label={t('recurring.save')} onPress={save} />

              <BottomSheet visible={sheet === 'category'} onClose={() => setSheet(null)} title={t('recurring.pick.category')}>
                <Choice value={f.categoryId} onChange={(categoryId) => { set({ categoryId }); setSheet(null); }} options={cats.map((c) => categoryOption(c, cfg))} />
              </BottomSheet>
              <BottomSheet visible={sheet === 'account'} onClose={() => setSheet(null)} title={t('recurring.pick.account')}>
                <Choice value={f.accountId} onChange={(accountId) => { set({ accountId }); setSheet(null); }} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
              </BottomSheet>
              <BottomSheet visible={sheet === 'repeat'} onClose={() => setSheet(null)} title={t('recurring.sheet.repeat')}>
                <Choice value={f.frequency} onChange={(frequency) => set({ frequency })} options={FREQ.map((v) => ({ value: v, label: t(`recurring.freq.${v}` as MessageKey) }))} />
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <T>{t('recurring.sheet.every')}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm }}>
                    <IconButton label={t('recurring.interval_dec')} onPress={() => set({ intervalText: String(Math.max(1, interval - 1)) })}>
                      <T v="sectionTitle">−</T>
                    </IconButton>
                    <T style={{ minWidth: 70, textAlign: 'center' }}>{`${interval} ${t(`frequency.${f.frequency}` as MessageKey)}`}</T>
                    <IconButton label={t('recurring.interval_inc')} onPress={() => set({ intervalText: String(Math.min(9999, interval + 1)) })}>
                      <T v="sectionTitle">+</T>
                    </IconButton>
                  </View>
                </View>
                {f.frequency === 'month' && (
                  <>
                    <T v="label">{t('recurring.sheet.on_day')}</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((n) => {
                        const on = n === startDay;
                        return (
                          <Pressable
                            key={n}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                            accessibilityLabel={String(n)}
                            onPress={() => set({ startText: formatDate(startForDay(today, n)) })}
                            style={{ width: '12.6%', minHeight: MIN_TOUCH - 8, alignItems: 'center', justifyContent: 'center', borderRadius: th.r.sm, borderWidth: 1, borderColor: on ? th.c.primary : th.c.borderControl, backgroundColor: on ? th.c.primary : th.c.surface }}
                          >
                            <T color={on ? 'onPrimary' : 'ink'}>{String(n)}</T>
                          </Pressable>
                        );
                      })}
                    </View>
                    {startDay > 28 && <T v="caption" color="inkTertiary">{tf('recurring.sheet.month_note', { d: startDay })}</T>}
                  </>
                )}
                <Button label={t('recurring.sheet.done')} onPress={() => setSheet(null)} />
              </BottomSheet>
              <BottomSheet visible={sheet === 'start' || sheet === 'end'} onClose={() => setSheet(null)} title={sheet === 'end' ? t('recurring.pick.date_end') : t('recurring.pick.date_start')}>
                <Field label={sheet === 'end' ? t('recurring.pick.date_end') : t('recurring.pick.date_start')} value={dateText} onChangeText={setDateText} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={dateErr} />
                {sheet === 'end' && <Button kind="secondary" label={t('recurring.pick.clear_end')} onPress={() => { set({ endText: '' }); setSheet(null); }} />}
                <Button label={t('recurring.sheet.done')} onPress={() => applyDate(sheet === 'end' ? 'end' : 'start')} />
              </BottomSheet>
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
