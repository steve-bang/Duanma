/**
 * Mục đích: xóa mềm một giao dịch kèm hộp xác nhận và các ghi chú hệ quả (khoản trả nợ, phí đi kèm, số dư âm).
 * Quy tắc: D-09 (cảnh báo, không chặn, khi xóa làm tài khoản không cho âm xuống dưới 0); không xóa cứng.
 * Phụ thuộc: AppRuntime, undoStore, i18n.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { Alert } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { useRuntime } from '@/runtime/AppRuntime';
import { pushUndo } from '@/runtime/undoStore';

/** Trả về hàm `confirmDelete`; `onDone` chạy sau khi xóa xong, `onError` nhận khóa thông báo khi xóa lỗi. */
export function useTxnDelete() {
  const { cfg, ledger, bump } = useRuntime();
  return (
    x: { id: string; version: number; isDebt: boolean },
    onDone?: () => void,
    onError?: (key: MessageKey) => void,
  ) => {
    const notes: string[] = [];
    if (x.isDebt) notes.push(t('activity.delete_debt_note'));
    if (ledger?.feesOf(x.id).length) notes.push(t('activity.delete_fee_note'));
    if (ledger?.negativeAfterDelete(x.id).length) notes.push(t('activity.delete_negative_note'));
    Alert.alert(t('activity.delete_confirm'), notes.length ? notes.join('\n\n') : undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          try {
            ledger?.deleteTxn(x.id, x.version);
            pushUndo(x.id, cfg.txn.undoStackMax);
            bump();
            onDone?.();
          } catch (e) {
            onError?.(domainErrorKey(e, hasKey));
          }
        },
      },
    ]);
  };
}
