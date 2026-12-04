import { describe, expect, it } from 'vitest';
import { DomainError } from '@pfm/domain';
import { parseBackup, RESTORE_SECTIONS, type RestoreSummary } from '@pfm/data';
import { restoreErrorKey, summaryLines, totalAdded } from '../src/logic/restoreVm';

const empty = () =>
  ({
    counts: Object.fromEntries(RESTORE_SECTIONS.map((k) => [k, { add: 0, skip: 0 }])),
  }) as RestoreSummary;

describe('restoreVm', () => {
  it('ánh xạ lỗi tệp sang chuỗi giao diện', () => {
    const key = (text: string) => {
      try {
        parseBackup(text);
      } catch (e) {
        return restoreErrorKey(e);
      }
    };
    expect(key('abc')).toBe('restore.error.not_backup');
    expect(key('{"schema":9}')).toBe('restore.error.newer');
    expect(restoreErrorKey(new DomainError('invalid_input', 'corrupt'))).toBe('restore.error.corrupt');
    expect(restoreErrorKey(new DomainError('invalid_input', 'conflict'))).toBe('restore.error.conflict');
    expect(restoreErrorKey(new Error('x'))).toBe('state.error.title');
  });
  it('tóm tắt chỉ liệt kê nhóm có dữ liệu và cộng tổng số thêm', () => {
    const s = empty();
    s.counts.accounts = { add: 1, skip: 0 };
    s.counts.transactions = { add: 3, skip: 2 };
    expect(summaryLines(s).map((l) => l.section)).toEqual(['accounts', 'transactions']);
    expect(totalAdded(s)).toBe(4);
    expect(totalAdded(empty())).toBe(0);
  });
});
