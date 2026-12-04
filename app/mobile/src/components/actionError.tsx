/**
 * Mục đích: bắt lỗi nghiệp vụ của thao tác từ giao diện và hiển thị thành thông báo (không để lỗi làm sập màn hình).
 * Quy tắc liên quan: mã lỗi domain → khóa chuỗi `error.<code>` (xem logic/authErrors). Phụ thuộc: ui, i18n.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import React, { useCallback, useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { T } from './ui';

/** Hook: `run(f)` chạy `f`; trả true nếu thành công, lỗi thì ghi lại thông báo và trả false. */
export function useActionError() {
  const [error, setError] = useState<MessageKey>();
  const run = useCallback((f: () => unknown): boolean => {
    try {
      f();
      setError(undefined);
      return true;
    } catch (e) {
      setError(domainErrorKey(e, hasKey));
      return false;
    }
  }, []);
  const clear = useCallback(() => setError(undefined), []);
  return { error, run, clear };
}

/** Dòng thông báo lỗi (đọc được bởi trình đọc màn hình); không hiện gì khi không có lỗi. */
export function ErrorNote({ error }: { error?: MessageKey }) {
  if (!error) return null;
  return (
    <T v="secondary" color="error" accessibilityLiveRegion="polite">
      {t(error)}
    </T>
  );
}
