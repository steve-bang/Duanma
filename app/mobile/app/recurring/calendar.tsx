/**
 * Mục đích: lịch các khoản định kỳ sắp đến hạn (REC-03) — lưới tháng có chấm chi/thu, danh sách theo ngày, nhãn trạng thái.
 * Quy tắc: REC-BR-003/010 (tự ghi hay hỏi trước, lần chờ xác nhận). Màu chấm luôn kèm chữ ở danh sách và chú thích.
 * Phụ thuộc: logic/recurringVm.buildCalendar, useData, ui.
 */
import { addMonthsAnchored } from '@pfm/domain';
import { t, tf, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CategoryTile } from '@/components/categoryIcon';
import { StatusTag } from '@/components/statusTag';
import { categoryLook } from '@/logic/categoryStyle';
import { formatDate, formatMoney, localToday } from '@/logic/format';
import { buildCalendar } from '@/logic/recurringVm';
import { Card, IconButton, MoneyText, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { MIN_TOUCH, useTheme } from '@/theme';

const WD = [1, 2, 3, 4, 5, 6, 0] as const;

export default function RecurringCalendar() {
  const router = useRouter();
  const th = useTheme();
  const { cfg } = useRuntime();
  const { state, reload } = useData();
  const today = localToday(new Date());
  const [ym, setYm] = useState(today.slice(0, 7));
  const [sel, setSel] = useState<string>();
  const shift = (n: number) => {
    setYm(addMonthsAnchored(`${ym}-01`, n, 1).slice(0, 7));
    setSel(undefined);
  };
  return (
    <Screen>
      <PageHeader title={t('recurring.calendar.title')} onBack={() => router.back()} />
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const cal = buildCalendar(d.rules, d.occurrences, ym);
          const items = sel ? cal.items.filter((i) => i.date === sel) : cal.items;
          const dates = [...new Set(items.map((i) => i.date))];
          const money = (v: number, accId: string) => formatMoney(v, d.accounts.find((a) => a.id === accId)?.currency ?? cfg.baseCurrency, cfg);
          return (
            <>
              <Card style={{ gap: th.s.ssm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <IconButton label={t('recurring.cal.prev')} onPress={() => shift(-1)}>
                    <ChevronLeft size={22} color={th.c.ink} />
                  </IconButton>
                  <T v="cardTitle" accessibilityRole="header">{tf('recurring.cal.month', { m: `${ym.slice(5)}/${ym.slice(0, 4)}` })}</T>
                  <IconButton label={t('recurring.cal.next')} onPress={() => shift(1)}>
                    <ChevronRight size={22} color={th.c.ink} />
                  </IconButton>
                </View>
                <View style={{ flexDirection: 'row' }}>
                  {WD.map((w) => (
                    <View key={w} style={{ flex: 1, alignItems: 'center' }}>
                      <T v="caption" color="inkTertiary">{t(`cal.wd.${w}` as MessageKey)}</T>
                    </View>
                  ))}
                </View>
                {cal.weeks.map((w, i) => (
                  <View key={i} style={{ flexDirection: 'row' }}>
                    {w.map((date, k) => {
                      if (!date) return <View key={k} style={{ flex: 1, height: MIN_TOUCH }} />;
                      const mk = cal.marks[date];
                      const on = sel === date;
                      const isToday = date === today;
                      const label = [formatDate(date), mk?.expense ? t('recurring.cal.mark_expense') : '', mk?.income ? t('recurring.cal.mark_income') : ''].filter(Boolean).join(', ');
                      return (
                        <Pressable
                          key={k}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on }}
                          accessibilityLabel={label}
                          onPress={() => setSel(on ? undefined : date)}
                          style={{ flex: 1, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <View style={{ minWidth: 36, height: 32, borderRadius: th.r.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? th.c.primary : 'transparent', borderWidth: isToday && !on ? 1 : 0, borderColor: th.c.primary }}>
                            <T color={on ? 'onPrimary' : 'ink'}>{String(Number(date.slice(8)))}</T>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 3, height: 6 }}>
                            {mk?.expense && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: th.c.expense }} />}
                            {mk?.income && <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: th.c.income }} />}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
                <View style={{ flexDirection: 'row', gap: th.s.smd }}>
                  <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: th.c.expense }} />
                    <T v="caption" color="inkSecondary">{t('recurring.cal.legend_expense')}</T>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: th.c.income }} />
                    <T v="caption" color="inkSecondary">{t('recurring.cal.legend_income')}</T>
                  </View>
                </View>
              </Card>
              {dates.length === 0 && <T color="inkSecondary">{t('recurring.cal.empty')}</T>}
              {dates.map((date) => (
                <View key={date} style={{ gap: th.s.ssm }}>
                  <T v="label" color="inkSecondary">{tf('recurring.cal.day', { date: formatDate(date).slice(0, 5) })}</T>
                  {items.filter((i) => i.date === date).map((i) => {
                    const cat = d.categories.find((c) => c.id === i.categoryId);
                    const look = cat ? categoryLook(cat, cfg) : { icon: cfg.categoryStyle.fallbackIcon, color: th.c.inkSecondary };
                    const accName = d.accounts.find((a) => a.id === i.accountId)?.name ?? '';
                    return (
                      <Card key={`${i.ruleId}|${i.date}`} style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.s12 }}>
                        <CategoryTile icon={look.icon} color={look.color} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <T style={{ fontWeight: '600' }}>{i.name}</T>
                          <T v="caption" color="inkSecondary">{`${accName} · ${t(i.mode === 'auto' ? 'recurring.mode_tag.auto' : 'recurring.mode_tag.ask')}`}</T>
                          {i.pending && <StatusTag tone="warning" text={t('recurring.pending')} />}
                        </View>
                        <MoneyText kind={i.kind} text={`${i.kind === 'expense' ? '−' : '+'}${money(i.amountMinor, i.accountId)}`} />
                      </Card>
                    );
                  })}
                </View>
              ))}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
