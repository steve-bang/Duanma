/**
 * Mục đích: danh sách giao dịch nhóm theo ngày (mới nhất trước) với tìm kiếm gọn, sheet bộ lọc, hoàn tác xóa mềm (không xóa cứng).
 * Quy tắc: TXN-BR-018/019/020/021 (danh sách, tìm, lọc, thứ tự), GBR (không xóa vĩnh viễn dữ liệu người dùng).
 * Xóa giao dịch nằm ở màn sửa (theo canvas ACT-04); hoàn tác hiện ở đây qua undoStore.
 * Phụ thuộc: useData, LedgerService, logic/activityVm, ui.
 */
import { hasKey, t, tf, type MessageKey } from '@pfm/i18n';
import { domainErrorKey } from '@/logic/authErrors';
import { ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { localToday } from '@/logic/format';
import { addMonthKey } from '@pfm/domain';
import { EMPTY_FILTER, filterTxns, groupByDay, isFiltering, sheetFilterCount, monthOfFilter, withMonth, type ActivityFilter } from '@/logic/activityVm';
import { readyOrEmpty } from '@/logic/screenState';
import { ActivityFilterSheet } from '@/components/activityFilterSheet';
import { ActivityGroups } from '@/components/activityList';
import { Button, Card, Choice, Fab, IconButton, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { popUndo, useUndoStack } from '@/runtime/undoStore';
import { useTheme } from '@/theme';

export default function Activity() {
  const { cfg, ledger, bump } = useRuntime();
  const { state, reload } = useData();
  const th = useTheme();
  const router = useRouter();
  /** Ngăn xếp giao dịch vừa xóa (mới nhất cuối); hoàn tác từng cái một, tối đa `cfg.txn.undoStackMax`. */
  const undo = useUndoStack();
  const { accountId: presetAccount } = useLocalSearchParams<{ accountId?: string }>();
  const [filter, setFilterRaw] = useState<ActivityFilter>(EMPTY_FILTER);
  useEffect(() => {
    // Mở từ chi tiết tài khoản: lọc sẵn theo tài khoản đó.
    if (presetAccount) setFilterRaw({ ...EMPTY_FILTER, accountId: presetAccount });
  }, [presetAccount]);
  const [shownCount, setShownCount] = useState(cfg.activityPageSize);
  const [searching, setSearching] = useState(false);
  const [sheet, setSheet] = useState(false);
  /** Đổi bộ lọc thì quay về trang đầu. */
  const setFilter = (f: ActivityFilter) => {
    setFilterRaw(f);
    setShownCount(cfg.activityPageSize);
  };
  const today = localToday(new Date());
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
  const nFilters = sheetFilterCount(filter);
  const closeSearch = () => {
    setSearching(false);
    setFilter({ ...filter, query: '' });
  };
  return (
    <Screen
      fab={
        <Fab label={t('tab.add')} onPress={() => router.push('/(tabs)/add')}>
          <Plus color={th.c.onPrimary} size={28} />
        </Fab>
      }
    >
      {searching ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm }}>
          <IconButton label={t('activity.search_close')} onPress={closeSearch}>
            <ChevronLeft color={th.c.ink} size={24} />
          </IconButton>
          <View
            style={{
              flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, paddingHorizontal: th.s.s12,
              borderRadius: th.r.md, borderWidth: 2, borderColor: th.c.primary, backgroundColor: th.c.surface,
            }}
          >
            <Search color={th.c.inkSecondary} size={18} />
            <TextInput
              autoFocus
              accessibilityLabel={t('activity.search')}
              value={filter.query}
              onChangeText={(query) => setFilter({ ...filter, query })}
              returnKeyType="search"
              placeholder={t('activity.search')}
              placeholderTextColor={th.c.inkTertiary}
              style={[{ flex: 1, color: th.c.ink, fontSize: 14, paddingVertical: th.s.ssm }, { outlineWidth: 0 } as object]}
            />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="pageTitle" accessibilityRole="header">
            {t('activity.title')}
          </T>
          <View style={{ flexDirection: 'row' }}>
            <IconButton label={t('activity.search_open')} onPress={() => setSearching(true)}>
              <Search color={th.c.ink} size={22} />
            </IconButton>
            <IconButton
              label={nFilters > 0 ? `${t('activity.filter_open')} (${nFilters})` : t('activity.filter_open')}
              onPress={() => setSheet(true)}
            >
              <View>
                <SlidersHorizontal color={th.c.ink} size={22} />
                {nFilters > 0 && (
                  <View
                    style={{
                      position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: 5,
                      backgroundColor: th.c.primary,
                    }}
                  />
                )}
              </View>
            </IconButton>
          </View>
        </View>
      )}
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
                popUndo();
                setUndoErr(undefined);
                bump();
              } catch (e) {
                setUndoErr(domainErrorKey(e, hasKey));
              }
            }}
          />
        </Card>
      )}
      {!searching && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm }}>
          {(() => {
            const cur = monthOfFilter(filter);
            const step = (n: number) => setFilter(withMonth(filter, addMonthKey(cur ?? localToday(new Date()).slice(0, 7), n)));
            const label = cur ? `${cur.slice(5)}/${cur.slice(0, 4)}` : filter.from || filter.to ? t('activity.month.custom') : t('activity.month.all');
            return (
              <>
                <IconButton label={t('activity.month.prev')} onPress={() => step(-1)}>
                  <ChevronLeft color={th.c.ink} size={20} />
                </IconButton>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${t('activity.month.toggle')}: ${label}`}
                  onPress={() => setFilter(withMonth(filter, cur ? null : localToday(new Date()).slice(0, 7)))}
                  style={{ minHeight: 40, paddingHorizontal: th.s.smd, justifyContent: 'center', borderRadius: th.r.pill, borderWidth: 1, borderColor: cur ? th.c.primary : th.c.borderControl, backgroundColor: cur ? th.c.primaryTint : th.c.surface }}
                >
                  <T color={cur ? 'primary' : 'ink'}>{label}</T>
                </Pressable>
                <IconButton label={t('activity.month.next')} onPress={() => step(1)}>
                  <ChevronRight color={th.c.ink} size={20} />
                </IconButton>
              </>
            );
          })()}
        </View>
      )}
      {!searching && (
        <Choice
          value={filter.type}
          onChange={(type) => setFilter({ ...filter, type })}
          options={[
            { value: 'all', label: t('activity.filter.all') },
            { value: 'expense', label: t('txn.type.expense') },
            { value: 'income', label: t('txn.type.income') },
            { value: 'transfer', label: t('txn.type.transfer') },
          ]}
        />
      )}
      {isFiltering(filter) && !searching && (
        <Button
          kind="secondary"
          label={t('activity.filter.clear')}
          onPress={() => setFilter(EMPTY_FILTER)}
        />
      )}
      {searching && filter.query.trim() === '' && (
        <T v="secondary" color="inkTertiary">
          {t('activity.search_hint')}
        </T>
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
          if (searching && filter.query.trim() === '') return null;
          const all = filterTxns(d.txns, d.accounts, d.categories, filter);
          const page = all.slice(0, shownCount);
          return (
            <>
              {searching && (
                <T v="secondary" color="inkSecondary" accessibilityLiveRegion="polite">
                  {tf('activity.results', { n: all.length })}
                </T>
              )}
              <ActivityGroups
                groups={groupByDay(page, d.accounts, d.categories, today, cfg)}
                onPress={(id) => router.push({ pathname: '/txn/detail', params: { id } })}
              />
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
      <ActivityFilterSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        filter={filter}
        onApply={setFilter}
        accounts={state.kind === 'ready' ? state.data.accounts : []}
        categories={state.kind === 'ready' ? state.data.categories : []}
      />
    </Screen>
  );
}
