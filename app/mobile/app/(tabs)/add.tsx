/**
 * Mục đích: Thêm giao dịch (chi, thu, chuyển + phí). Kiểm tra bằng validateTxnForm, lưu qua LedgerService.
 * Quy tắc: TXN-BR-002..014, chống ghi trùng bằng idempotencyKey sinh một lần mỗi lần mở biểu mẫu.
 * D-62: danh mục mới + giao dịch ghi trong MỘT transaction (lỗi thì không để lại danh mục), phí chuyển có danh mục chọn được,
 * mặc định thông minh (tài khoản/danh mục gần nhất), ngày nhanh, nhân bản từ giao dịch, hành vi sau khi lưu theo cấu hình.
 * Phụ thuộc: useData, logic/txnForm, ui.
 */
import { t, tf, hasKey, type MessageKey } from '@pfm/i18n';
import { dueDateAt, suggestCrossAmount, uuidv7, type Frequency } from '@pfm/domain';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Crypto from 'expo-crypto';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { buildBudgetRows, newlyCrossed } from '@/logic/planVm';
import { amountToText, formatDate, formatMoney, localToday, parseAmountText } from '@/logic/format';
import {
  currencyOfAccount,
  duplicateForm,
  FEE_AUTO,
  quickDateText,
  refundCandidates,
  resolveNamedCategory,
  suggestDefaults,
  validateTxnForm,
  type FormErrors,
  type TxnFormState,
  type TxnKind,
} from '@/logic/txnForm';
import { foreignInfo } from '@/logic/accountsVm';
import { StatusTag } from '@/components/statusTag';
import { Button, Card, Choice, Field, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';
import { categoryOption } from '@/logic/categoryStyle';

/** Id tạm cho danh mục sẽ được tạo/chọn khi lưu; chỉ để qua bước kiểm tra form trước khi ghi. */
const PENDING_NEW = 'pending:new-category';
const PENDING_FEE = 'pending:fee-category';

const fresh = (): TxnFormState => ({
  kind: 'expense',
  amountText: '',
  dateText: formatDate(localToday(new Date())),
  note: '',
  feeText: '',
  idempotencyKey: uuidv7(Date.now(), (n) => Crypto.getRandomBytes(n)),
});

export default function AddTxn() {
  const { cfg, ledger, repos, recurring, bump } = useRuntime();
  const { state, reload } = useData();
  const router = useRouter();
  const { from, transferFrom, transferTo } = useLocalSearchParams<{ from?: string; transferFrom?: string; transferTo?: string }>();
  const applied = useRef<string>('');
  const [f, setF] = useState<TxnFormState>(fresh);
  const [errors, setErrors] = useState<FormErrors>({});
  const [newCat, setNewCat] = useState('');
  const [fail, setFail] = useState<MessageKey>();
  const [savedNote, setSavedNote] = useState(false);
  const [repeat, setRepeat] = useState<'none' | Frequency>('none');
  const [budgetAlert, setBudgetAlert] = useState<string[]>([]);
  const set = (p: Partial<TxnFormState>) => {
    setSavedNote(false);
    setBudgetAlert([]);
    setF((x) => ({ ...x, ...p }));
  };

  // Nhân bản (?from=<id>) hoặc điền sẵn gợi ý theo loại: chỉ khi ô tài khoản còn trống để không ghi đè lựa chọn của người dùng.
  useEffect(() => {
    if (state.kind !== 'ready') return;
    const d = state.data;
    if (from && applied.current !== `dup:${from}`) {
      applied.current = `dup:${from}`;
      const x = d.txns.find((y) => y.id === from);
      const dup = x && duplicateForm(x, d.accounts, cfg, new Date(), fresh().idempotencyKey);
      if (dup) {
        setF(dup);
        return;
      }
    }
    // Từ chi tiết tài khoản: mở sẵn Chuyển khoản với tài khoản nguồn đã chọn.
    if (transferFrom && applied.current !== `tf:${transferFrom}`) {
      applied.current = `tf:${transferFrom}`;
      if (d.accounts.some((a) => a.id === transferFrom && !a.archived)) {
        setF((x) => ({ ...fresh(), idempotencyKey: x.idempotencyKey, kind: 'transfer', accountId: transferFrom }));
        return;
      }
    }
    // Từ cảnh báo số dư âm: mở sẵn Chuyển khoản với tài khoản đích đã chọn.
    if (transferTo && applied.current !== `tt:${transferTo}`) {
      applied.current = `tt:${transferTo}`;
      if (d.accounts.some((a) => a.id === transferTo && !a.archived)) {
        setF((x) => ({ ...fresh(), idempotencyKey: x.idempotencyKey, kind: 'transfer', toAccountId: transferTo }));
        return;
      }
    }
    if (f.accountId) return;
    const sug = suggestDefaults(
      d.txns,
      d.accounts,
      d.categories,
      f.kind,
    );
    if (sug.accountId) setF((x) => ({ ...x, ...sug }));
  }, [state.kind, f.kind, from, transferFrom, transferTo]);

  /** Dùng lại danh mục cùng tên (khôi phục nếu đang lưu trữ) hoặc tạo mới; gọi trong transaction của lần lưu. */
  const ensureCategory = (name: string, type: 'expense' | 'income'): string => {
    const r = resolveNamedCategory(repos?.listCategories() ?? [], name, type);
    if (r.kind === 'create') return ledger!.createCategory({ name, type }).id;
    if (r.kind === 'restore') ledger!.editCategory(r.id, { archived: false });
    return r.id;
  };

  /** So sánh tiến độ ngân sách tháng của giao dịch trước và sau khi lưu; trả các dòng cảnh báo. */
  const crossedBudgets = (d: Extract<typeof state, { kind: 'ready' }>['data'], month: string): string[] => {
    if (!repos || !/^\d{4}-\d{2}$/.test(month)) return [];
    const today = localToday(new Date());
    const rows = (txns: typeof d.txns) =>
      buildBudgetRows(d.budgets, month, d.accounts, d.categories, txns, d.rates, today, cfg);
    return newlyCrossed(rows(d.txns), rows(repos.listTxns())).map((r) =>
      tf('budget.alert.crossed', {
        name: r.scopeNames ? r.scopeNames.join(', ') : t('budget.alert.total'),
        pct: Math.round(r.progress.usageRatio * 100),
      }),
    );
  };

  const save = () => {
    if (state.kind !== 'ready' || !ledger || !repos) return;
    const d = state.data;
    // Danh mục mới chỉ được tạo SAU khi form hợp lệ và cùng transaction với giao dịch: lưu lỗi thì không để lại gì.
    const wantsNew = f.kind !== 'transfer' && !f.refundOfId && !f.categoryId && !!newCat.trim();
    const feeChoice = f.feeCategoryId && f.feeCategoryId !== FEE_AUTO ? f.feeCategoryId : undefined;
    const r = validateTxnForm(
      { ...f, categoryId: wantsNew ? PENDING_NEW : f.categoryId },
      d.accounts.filter((a) => !a.archived),
      cfg,
      feeChoice ?? PENDING_FEE,
    );
    setErrors(r.ok ? {} : r.errors);
    if (!r.ok) return;
    let usedCat: string | undefined;
    try {
      repos.atomic(() => {
        const input = { ...r.input } as Record<string, unknown>;
        if (input.categoryId === PENDING_NEW)
          input.categoryId = ensureCategory(newCat, f.kind === 'refund' ? 'expense' : (f.kind as 'expense' | 'income'));
        let fee: { amountMinor: number; categoryId: string; description: string } | undefined;
        if (r.fee) {
          const categoryId =
            r.fee.categoryId === PENDING_FEE
              ? ensureCategory(t(`category.default.${cfg.txn.transferFeeCategoryCode}` as MessageKey), 'expense')
              : r.fee.categoryId;
          fee = { amountMinor: r.fee.amountMinor, categoryId, description: t('txn.fee.description') };
        }
        usedCat = input.categoryId as string | undefined;
        ledger.createTxn(input as never, fee);
      });
      if (repeat !== 'none' && (f.kind === 'expense' || f.kind === 'income') && usedCat) {
        // Giao dịch này đã ghi, quy tắc bắt đầu từ kỳ kế tiếp (REC-BR-001); lỗi tạo quy tắc (ví dụ hết giới hạn gói) không làm mất giao dịch.
        const date = String(r.input.date ?? '');
        const start = dueDateAt({ frequency: repeat, interval: 1, startDate: date } as never, 1);
        const cat = d.categories.find((c) => c.id === usedCat);
        try {
          recurring?.createRule({
            name: f.note.trim() || cat?.name || t('recurring.new'),
            kind: f.kind,
            amountMinor: Number(r.input.amountMinor),
            categoryId: usedCat,
            accountId: String(r.input.accountId),
            frequency: repeat,
            interval: 1,
            startDate: start,
            mode: cfg.recurring.defaultMode,
          });
          setRepeat('none');
        } catch (e) {
          bump();
          setFail(domainErrorKey(e, hasKey));
          return;
        }
      }
      bump();
      setFail(undefined);
      setNewCat('');
      // Cảnh báo ngân sách: chi vừa lưu làm một ngân sách chạm thêm ngưỡng (theo cấu hình) thì báo ngay.
      const alerts = crossedBudgets(d, String(r.input.date ?? '').slice(0, 7));
      setBudgetAlert(alerts);
      if (alerts.length > 0 && cfg.txn.addAfterSave === 'activity') Alert.alert(alerts.join('\n'));
      if (cfg.txn.addAfterSave === 'activity') {
        setF(fresh());
        router.push('/(tabs)/activity');
      } else {
        // Ở lại để ghi tiếp: giữ loại, tài khoản, danh mục, ngày; chỉ xóa số tiền, ghi chú, phí và sinh khóa chống trùng mới.
        setF((x) => ({
          ...x,
          ...(wantsNew && usedCat ? { categoryId: usedCat } : {}),
          amountText: '',
          note: '',
          feeText: '',
          idempotencyKey: fresh().idempotencyKey,
        }));
        setSavedNote(true);
      }
    } catch (e) {
      setFail(domainErrorKey(e, hasKey));
    }
  };

  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('txn.add')}
      </T>
      <StateView state={state} onRetry={reload}>
        {(d) => {
          const accounts = d.accounts.filter((a) => !a.archived);
          const cats = d.categories.filter(
            (c) => !c.archived && c.type === (f.kind === 'refund' ? 'expense' : f.kind),
          );
          const cands = f.kind === 'refund' ? refundCandidates(d.txns) : [];
          const feeCats = d.categories.filter((c) => !c.archived && c.type === 'expense');
          // Nhiều loại tiền: ghi kèm tiền tệ trong tên tài khoản để chọn đúng.
          const multiCur = new Set(accounts.map((a) => a.currency)).size > 1;
          const accOpts = accounts.map((a) => ({
            value: a.id,
            label: multiCur ? `${a.name} (${a.currency})` : a.name,
          }));
          if (accounts.length === 0)
            return (
              <>
                <T color="inkSecondary">{t('txn.no_account')}</T>
                <Button label={t('txn.no_account.cta')} onPress={() => router.push('/accounts/new')} />
              </>
            );
          return (
            <>
              <Choice<TxnKind>
                value={f.kind}
                onChange={(kind) => {
                  // Chạm lại loại đang chọn thì giữ nguyên: đặt lại sẽ xóa tài khoản/danh mục mà không có gợi ý nào chạy lại.
                  if (kind === f.kind) return;
                  set({ kind, accountId: undefined, toAccountId: undefined, categoryId: undefined, refundOfId: undefined });
                }}
                options={[
                  { value: 'expense', label: t('txn.type.expense') },
                  { value: 'income', label: t('txn.type.income') },
                  { value: 'transfer', label: t('txn.type.transfer') },
                  { value: 'refund', label: t('txn.type.refund') },
                ]}
              />
              <Field
                label={t('txn.amount')}
                value={f.amountText}
                onChangeText={(v) => set({ amountText: v })}
                keyboardType="decimal-pad"
                error={errors.amount}
              />
              {(() => {
                const cur = currencyOfAccount(d.accounts, f.accountId, cfg);
                const exp = cfg.currencies.find((c) => c.code === cur)?.exponent ?? 0;
                const p = parseAmountText(f.amountText, exp, cfg.txn.amountSuffixes);
                const fx =
                  cur !== cfg.baseCurrency && p.ok && p.minor > 0
                    ? foreignInfo({ currency: cur }, p.minor, d.rates, localToday(new Date()), cfg)
                    : null;
                return (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <StatusTag tone="info" text={cur} />
                    {cur !== cfg.baseCurrency && fx?.convertedMinor !== undefined && (
                      <T v="caption" color="inkSecondary">{`≈ ${formatMoney(fx.convertedMinor, cfg.baseCurrency, cfg)}`}</T>
                    )}
                    {cur !== cfg.baseCurrency && fx && fx.convertedMinor === undefined && (
                      <T v="caption" color="warning">{t('txn.fx.no_rate')}</T>
                    )}
                  </View>
                );
              })()}
              <T v="label">{f.kind === 'transfer' ? t('txn.from') : t('txn.account')}</T>
              <Choice
                value={f.accountId}
                onChange={(accountId) => set({ accountId })}
                options={accOpts}
                label={t('txn.pick_account')}
              />
              {errors.account && (
                <T v="secondary" color="error">
                  {t(errors.account)}
                </T>
              )}
              {f.kind === 'refund' && cands.length > 0 && (
                <>
                  <T v="label">{t('txn.refund_of')}</T>
                  <Choice
                    value={f.refundOfId ?? 'none'}
                    onChange={(v) => {
                      const c = cands.find((x) => x.id === v);
                      set({ refundOfId: c?.id, accountId: c?.accountId ?? f.accountId });
                    }}
                    options={[
                      { value: 'none', label: t('txn.refund_of.none') },
                      ...cands.map((c) => {
                        const orig = d.txns.find((x) => x.id === c.id);
                        const cat = d.categories.find(
                          (k) => orig && 'categoryId' in orig && k.id === orig.categoryId,
                        );
                        const a = d.accounts.find((x) => x.id === c.accountId);
                        return {
                          value: c.id,
                          label: `${formatDate(c.date)} · ${cat?.name ?? ''} · ${formatMoney(c.remainingMinor, a?.currency ?? cfg.baseCurrency, cfg)} ${t('txn.refund_remaining')}`,
                        };
                      }),
                    ]}
                  />
                </>
              )}
              {f.kind === 'transfer' ? (
                <>
                  <T v="label">{t('txn.to')}</T>
                  <Choice
                    value={f.toAccountId}
                    onChange={(toAccountId) => set({ toAccountId })}
                    options={accOpts}
                  />
                  {errors.toAccount && (
                    <T v="secondary" color="error">
                      {t(errors.toAccount)}
                    </T>
                  )}
                  {(() => {
                    const fromCur = currencyOfAccount(d.accounts, f.accountId, cfg);
                    const toCur = f.toAccountId ? currencyOfAccount(d.accounts, f.toAccountId, cfg) : fromCur;
                    if (fromCur === toCur) return null;
                    const exp = (c: string) => cfg.currencies.find((x) => x.code === c)?.exponent ?? 0;
                    const amt = parseAmountText(f.amountText, exp(fromCur), cfg.txn.amountSuffixes);
                    const sug = amt.ok
                      ? suggestCrossAmount(amt.minor, fromCur, toCur, d.rates, localToday(new Date()), cfg)
                      : null;
                    return (
                      <>
                        <Field
                          label={tf('txn.to_amount', { cur: toCur })}
                          value={f.toAmountText ?? ''}
                          onChangeText={(v) => set({ toAmountText: v })}
                          keyboardType="decimal-pad"
                          help={t('txn.to_amount.help')}
                          error={errors.toAmount}
                        />
                        {sug !== null && sug > 0 && (
                          <Button
                            kind="secondary"
                            label={tf('txn.to_amount.use', { amount: formatMoney(sug, toCur, cfg) })}
                            onPress={() => set({ toAmountText: amountToText(sug, exp(toCur)) })}
                          />
                        )}
                      </>
                    );
                  })()}
                  <Field
                    label={`${t('txn.fee')} (${t('common.optional')})`}
                    value={f.feeText}
                    onChangeText={(v) => set({ feeText: v })}
                    keyboardType="decimal-pad"
                    error={errors.fee}
                  />
                  {f.feeText.trim() !== '' && (
                    <>
                      <T v="label">{t('txn.fee.category')}</T>
                      <Choice
                        value={f.feeCategoryId ?? FEE_AUTO}
                        onChange={(feeCategoryId) => set({ feeCategoryId })}
                        options={[
                          {
                            value: FEE_AUTO,
                            label: t(`category.default.${cfg.txn.transferFeeCategoryCode}` as MessageKey),
                          },
                          ...feeCats.map((c) => categoryOption(c, cfg)),
                        ]}
                      />
                    </>
                  )}
                </>
              ) : f.kind === 'refund' && f.refundOfId ? null : (
                <>
                  <T v="label">{t('txn.category')}</T>
                  {cats.length > 0 && (
                    <Choice
                      value={f.categoryId}
                      onChange={(categoryId) => set({ categoryId })}
                      options={cats.map((c) => categoryOption(c, cfg))}
                      label={t('txn.pick_category')}
                    />
                  )}
                  <Field
                    label={t('txn.new_category')}
                    value={newCat}
                    onChangeText={(v) => {
                      setNewCat(v);
                      if (v) set({ categoryId: undefined });
                    }}
                    error={errors.category}
                  />
                </>
              )}
              <Field
                label={t('txn.date')}
                value={f.dateText}
                onChangeText={(v) => set({ dateText: v })}
                help={t('txn.date.help')}
                keyboardType="numbers-and-punctuation"
                error={errors.date}
              />
              <Choice
                value={
                  f.dateText === quickDateText('today', new Date())
                    ? 'today'
                    : f.dateText === quickDateText('yesterday', new Date())
                      ? 'yesterday'
                      : undefined
                }
                onChange={(v) => set({ dateText: quickDateText(v === 'today' ? 'today' : 'yesterday', new Date()) })}
                options={[
                  { value: 'today', label: t('txn.date.today') },
                  { value: 'yesterday', label: t('txn.date.yesterday') },
                ]}
              />
              <Field
                label={`${t('txn.note')} (${t('common.optional')})`}
                value={f.note}
                onChangeText={(v) => set({ note: v })}
              />
              {(f.kind === 'expense' || f.kind === 'income') && (
                <>
                  <T v="label">{t('txn.repeat.label')}</T>
                  <Choice
                    value={repeat}
                    onChange={setRepeat}
                    options={(['none', 'day', 'week', 'month', 'year'] as const).map((v) => ({
                      value: v,
                      label: t(`txn.repeat.${v}` as MessageKey),
                    }))}
                  />
                  {repeat !== 'none' && <T v="caption" color="inkTertiary">{t('txn.repeat.hint')}</T>}
                </>
              )}
              {fail && (
                <T v="secondary" color="error" accessibilityLiveRegion="polite">
                  {t(fail)}
                </T>
              )}
              {budgetAlert.length > 0 && (
                <Card accessibilityRole="alert">
                  {budgetAlert.map((line) => (
                    <T key={line} v="secondary" color="warning">
                      {line}
                    </T>
                  ))}
                </Card>
              )}
              {savedNote && (
                <Card
                  accessibilityRole="alert"
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
                >
                  <T v="secondary">{t('txn.saved_inline')}</T>
                  <Button
                    kind="secondary"
                    label={t('txn.view_list')}
                    onPress={() => router.push('/(tabs)/activity')}
                  />
                </Card>
              )}
              <Button label={t('common.save')} onPress={save} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
