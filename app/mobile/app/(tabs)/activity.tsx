/**
 * Mục đích: danh sách giao dịch (mới nhất trước), xóa mềm + hoàn tác (không xóa cứng).
 * Quy tắc: TXN-BR-0xx (xóa mềm, khôi phục), GBR (không xóa vĩnh viễn dữ liệu người dùng).
 * Phụ thuộc: useData, LedgerService, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { domainErrorKey } from '@/logic/authErrors';
import { Plus, Trash2 } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable } from 'react-native';
import { formatDate } from '@/logic/format';
import { describeTxn } from '@/logic/txnRow';
import { EMPTY_FILTER, filterTxns, isFiltering, type ActivityFilter } from '@/logic/activityVm';
import { readyOrEmpty } from '@/logic/screenState';
import { Button, Card, Choice, Fab, Field, IconButton, MoneyText, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { useTheme } from '@/theme';

export default function Activity() {
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const th = useTheme();
  const router = useRouter();
  /** Ngăn xếp giao dịch vừa xóa (mới nhất cuối); hoàn tác từng cái một, tối đa `cfg.txn.undoStackMax`. */
  const [undo, setUndo] = useState<string[]>([]);
  const [filter, setFilterRaw] = useState<ActivityFilter>(EMPTY_FILTER);
  const [shownCount, setShownCount] = useState(cfg.activityPageSize);
  /** Đổi bộ lọc thì quay về trang đầu. */
  const setFilter = (f: ActivityFilter) => {
    setFilterRaw(f);
    setShownCount(cfg.activityPageSize);
  };
  const shown =
    state.kind === 'ready'
      ? readyOrEmpty(
          state.data,
          state.data.txns.length === 0 ||
            filterTxns(state.data.txns, state.data.accounts, state.data.categories, filter)
              .length === 0,
        )
      : state;
  const noResults = state.kind === 'ready' && state.data.txns.length > 0;
  const [undoErr, setUndoErr] = useState<MessageKey>();
  const deleteNote = (id: string, isDebt: boolean) => {
    const notes: string[] = [];
    if (isDebt) notes.push(t('activity.delete_debt_note'));
    if (ledger?.feesOf(id).length) notes.push(t('activity.delete_fee_note'));
    // D-09: cảnh báo (không chặn) nếu xóa làm tài khoản không cho âm xuống dưới 0.
    if (ledger?.negativeAfterDelete(id).length) notes.push(t('activity.delete_negative_note'));
    return notes.length ? notes.join('\n\n') : undefined;
  };
  const del = (id: string, version: number, isDebt: boolean) =>
    Alert.alert(t('activity.delete_confirm'), deleteNote(id, isDebt), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          try {
            ledger?.deleteTxn(id, version);
            setUndo((u) => [...u, id].slice(-Math.max(1, cfg.txn.undoStackMax)));
            setUndoErr(undefined);
            bump();
          } catch (e) {
            setUndoErr(domainErrorKey(e, hasKey));
          }
        },
      },
    ]);
  return (
    <Screen
      fab={
        <Fab label={t('tab.add')} onPress={() => router.push('/(tabs)/add')}>
          <Plus color={th.c.onPrimary} size={28} />
        </Fab>
      }
    >
      <T v="pageTitle" accessibilityRole="header">
        {t('activity.title')}
      </T>
      {undo.length > 0 && (
        <Card
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <T v="secondary">
            {undoErr ? t(undoErr) : undo.length > 1 ? tf('txn.deleted_n', { n: undo.length }) : t('txn.deleted')}
          </T>
          <Button
            kind="secondary"
            label={t('common.undo')}
            onPress={() => {
              try {
                ledger?.restoreTxn(undo[undo.length - 1]!);
                setUndo((u) => u.slice(0, -1));
                setUndoErr(undefined);
                bump();
              } catch (e) {
                setUndoErr(domainErrorKey(e, hasKey));
              }
            }}
          />
        </Card>
      )}
      <Field
        label={t('activity.search')}
        value={filter.query}
        onChangeText={(query) => setFilter({ ...filter, query })}
        returnKeyType="search"
      />
      <Choice
        value={filter.type}
        onChange={(type) => setFilter({ ...filter, type })}
        options={[
          { value: 'all', label: t('activity.filter.all') },
          { value: 'expense', label: t('txn.type.expense') },
          { value: 'income', label: t('txn.type.income') },
          { value: 'transfer', label: t('txn.type.transfer') },
          { value: 'refund', label: t('txn.type.refund') },
        ]}
      />
      {state.kind === 'ready' && state.data.accounts.length > 1 && (
        <Choice
          value={filter.accountId}
          onChange={(accountId) => setFilter({ ...filter, accountId })}
          options={[
            { value: 'all', label: t('activity.filter.all') },
            ...state.data.accounts.map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
      )}
      {isFiltering(filter) && (
        <Button
          kind="secondary"
          label={t('activity.filter.clear')}
          onPress={() => setFilter(EMPTY_FILTER)}
        />
      )}
      <StateView
        state={shown}
        onRetry={reload}
        empty={
          noResults
            ? { title: t('activity.no_results.title'), body: t('activity.no_results.body') }
            : { title: t('activity.empty.title'), body: t('activity.empty.body') }
        }
      >
        {(d) => {
          const all = filterTxns(d.txns, d.accounts, d.categories, filter);
          return (
            <>
              {all.slice(0, shownCount).map((x) => {
                  const row = describeTxn(x, d.accounts, d.categories, cfg);
                  return (
                    <Card
                      key={x.id}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.smd }}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${t('txn.edit')} ${formatDate(x.date)}`}
                        onPress={() => router.push({ pathname: '/txn/[id]', params: { id: x.id } })}
                        style={{ flex: 1, minHeight: 44 }}
                      >
                        <MoneyText kind={row.kind} text={row.amountText} />
                        <T v="secondary" color="inkSecondary">
                          {row.subtitle}
                        </T>
                        <T v="caption" color="inkTertiary">
                          {formatDate(x.date)}
                        </T>
                      </Pressable>
                      <IconButton
                        label={`${t('common.delete')} ${formatDate(x.date)}`}
                        onPress={() => del(x.id, x.version, x.type === 'debt_repayment')}
                      >
                        <Trash2 color={th.c.inkSecondary} size={20} />
                      </IconButton>
                    </Card>
                  );
                })}
              {all.length > shownCount && (
                <Button
                  kind="secondary"
                  label={t('activity.load_more')}
                  onPress={() => setShownCount(shownCount + cfg.activityPageSize)}
                />
              )}
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
