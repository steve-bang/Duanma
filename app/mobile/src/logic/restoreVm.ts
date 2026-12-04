/**
 * Mục đích: view-model màn Khôi phục dữ liệu — ánh xạ lỗi sang chuỗi, và tóm tắt "sẽ thêm / đã có" để người dùng xem trước.
 * Quy tắc liên quan: AUD-01; không ghi đè dữ liệu đang có (xem data/restore.ts).
 * Phụ thuộc: @pfm/data (kiểu), @pfm/domain, @pfm/i18n.
 */
import { DomainError } from '@pfm/domain';
import type { MessageKey } from '@pfm/i18n';
import type { RestoreSection, RestoreSummary } from '@pfm/data';

export function restoreErrorKey(e: unknown): MessageKey {
  if (e instanceof DomainError) {
    if (e.message.includes('not_json') || e.message.includes('not_backup'))
      return 'restore.error.not_backup';
    if (e.message.includes('newer_version')) return 'restore.error.newer';
    if (e.message.includes('too_large')) return 'restore.error.too_large';
    if (e.message.includes('conflict')) return 'restore.error.conflict';
    if (e.message.includes('corrupt')) return 'restore.error.corrupt';
  }
  return 'state.error.title';
}

export interface RestoreLine {
  section: RestoreSection;
  add: number;
  skip: number;
}

/** Các nhóm có dữ liệu trong tệp (thêm hoặc đã có), theo thứ tự cố định. */
export function summaryLines(s: RestoreSummary): RestoreLine[] {
  return (Object.keys(s.counts) as RestoreSection[])
    .map((section) => ({ section, ...s.counts[section] }))
    .filter((l) => l.add + l.skip > 0);
}

export const totalAdded = (s: RestoreSummary): number =>
  Object.values(s.counts).reduce((n, c) => n + c.add, 0);
