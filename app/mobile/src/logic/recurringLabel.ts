/** Mục đích: nhãn tần suất quy tắc định kỳ ("Hằng tháng · ngày 5", "Mỗi 2 tuần") — logic thuần, nhận hàm dịch để kiểm thử được. */
import { parseDate, type RecurringRule } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';

export function freqText(
  r: Pick<RecurringRule, 'frequency' | 'interval' | 'startDate'>,
  tr: { t: (k: MessageKey) => string; tf: (k: MessageKey, p: Record<string, string | number>) => string },
): string {
  if (r.interval !== 1) return `${tr.t('recurring.every')} ${r.interval} ${tr.t(`frequency.${r.frequency}` as MessageKey)}`;
  const base = tr.t(`recurring.freq1.${r.frequency}` as MessageKey);
  return r.frequency === 'month' ? `${base} · ${tr.tf('recurring.on_day', { d: parseDate(r.startDate).day })}` : base;
}
