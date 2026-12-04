/**
 * Mục đích: giữ bộ lọc kỳ và tài khoản của các màn Báo cáo (REP-01..07) để chia sẻ giữa các màn trong một phiên.
 * Quy tắc liên quan: REP-BR-001/005/006 (kỳ, tài khoản). Không lưu bền: mở lại ứng dụng về "Tháng này, tất cả tài khoản".
 * Phụ thuộc: react, logic/periodReport, logic/format.
 */
import { useSyncExternalStore } from 'react';
import { localToday } from '@/logic/format';
import { defaultFilter, type ReportFilter } from '@/logic/periodReport';

const thisMonth = () => localToday(new Date()).slice(0, 7);
let current: ReportFilter = defaultFilter(thisMonth());
const subs = new Set<() => void>();

export function setReportFilter(f: ReportFilter): void {
  current = f;
  subs.forEach((s) => s());
}

/** Về mặc định: tháng hiện tại, tất cả tài khoản. */
export const resetReportFilter = (): void => setReportFilter(defaultFilter(thisMonth()));

export function useReportFilter(): ReportFilter {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => current,
  );
}
