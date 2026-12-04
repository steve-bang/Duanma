/**
 * Mục đích: trạng thái màn hình thống nhất (tải, trống, lỗi, offline, không có quyền, sẵn sàng) và ánh xạ lỗi.
 * Quy tắc liên quan: 4.7 (Offline: thông báo rõ khi mất kết nối, không báo thành công giả), FAM-BR-009.
 * Phụ thuộc: @pfm/domain (DomainError).
 */
import { DomainError } from '@pfm/domain';

export type ScreenState<T> =
  | { kind: 'loading' }
  | { kind: 'empty' }
  | { kind: 'error'; message?: string }
  | { kind: 'offline' }
  | { kind: 'forbidden' }
  | { kind: 'ready'; data: T };

/** Chuyển lỗi bắt được thành trạng thái màn hình. */
export function stateFromError<T>(e: unknown, online: boolean): ScreenState<T> {
  if (!online) return { kind: 'offline' };
  if (e instanceof DomainError && e.code === 'permission_denied') return { kind: 'forbidden' };
  return { kind: 'error', message: e instanceof Error ? e.message : undefined };
}

/** Dữ liệu rỗng → empty, ngược lại ready. */
export function readyOrEmpty<T>(data: T, isEmpty: boolean): ScreenState<T> {
  return isEmpty ? { kind: 'empty' } : { kind: 'ready', data };
}
