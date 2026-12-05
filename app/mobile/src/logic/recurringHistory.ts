/**
 * Mục đích: dựng danh sách lịch sử các lần của một quy tắc (REC-08) và nhận diện lỗi cần xử lý (REC-10).
 * Quy tắc: REC-BR-005 (snapshot), REC-BR-008 (lỗi giữ chờ xử lý kèm lý do). Hàm thuần.
 */
import type { Occurrence } from '@pfm/domain';

export type OccTone = 'warning' | 'success' | 'neutral' | 'error' | 'info';
export interface HistoryRow {
  occurrence: Occurrence;
  key: 'pending' | 'recorded' | 'auto_recorded' | 'skipped' | 'failed';
  tone: OccTone;
}

/** Mới nhất trước; lần chờ có failure hiển thị là "failed". */
export function buildHistory(occurrences: readonly Occurrence[], ruleId: string): HistoryRow[] {
  return occurrences
    .filter((o) => o.ruleId === ruleId)
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))
    .map((o) => {
      if (o.status === 'pending' && o.failure) return { occurrence: o, key: 'failed', tone: 'error' };
      if (o.status === 'pending') return { occurrence: o, key: 'pending', tone: 'warning' };
      if (o.status === 'skipped') return { occurrence: o, key: 'skipped', tone: 'neutral' };
      if (o.status === 'auto_recorded') return { occurrence: o, key: 'auto_recorded', tone: 'info' };
      return { occurrence: o, key: 'recorded', tone: 'success' };
    });
}

export type FailKind = 'insufficient' | 'archived' | 'other';
export function failKind(failure?: string): FailKind {
  if (failure === 'insufficient_balance') return 'insufficient';
  if (failure === 'account_archived') return 'archived';
  return 'other';
}
