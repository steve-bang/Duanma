/**
 * Mục đích: ngăn xếp giao dịch vừa xóa mềm, dùng chung giữa màn Hoạt động (hiện nút Hoàn tác) và màn sửa giao dịch (nơi bấm Xóa).
 * Quy tắc: xóa mềm + hoàn tác từng cái một (D-09); chỉ giữ trong phiên, tối đa `cfg.txn.undoStackMax`.
 * Phụ thuộc: react.
 */
import { useSyncExternalStore } from 'react';

let stack: string[] = [];
const subs = new Set<() => void>();
const emit = () => subs.forEach((s) => s());

/** Thêm một giao dịch vừa xóa (mới nhất cuối), cắt bớt phần cũ vượt `max`. */
export function pushUndo(id: string, max: number): void {
  stack = [...stack, id].slice(-Math.max(1, max));
  emit();
}

/** Bỏ giao dịch mới nhất khỏi ngăn xếp (sau khi đã khôi phục). */
export function popUndo(): void {
  stack = stack.slice(0, -1);
  emit();
}

export function useUndoStack(): string[] {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => stack,
  );
}
