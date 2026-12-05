/**
 * Mục đích: Onboarding cho người dùng mới (ONB-01..06): giới thiệu → tài khoản đầu → danh mục → ngân sách đầu (tùy chọn)
 * → giao dịch đầu (tùy chọn) → hoàn tất. Bắt buộc 3 bước; thoát giữa chừng vẫn giữ tiến độ (lưu sau mỗi bước).
 * Quy tắc liên quan: ONB-BR-001 (Bỏ qua giới thiệu), ONB-BR-002..005 (số dư đầu không là thu nhập), ONB-BR-006 (danh mục chọn sẵn),
 * ONB-BR-007 (bước tùy chọn), ONB-BR-008..010; mức ngân sách gợi ý và đơn vị làm tròn lấy từ cấu hình.
 * Phụ thuộc: AppRuntime (ledger, plan, onboarding), ui, i18n, logic/onboardingVm.
 */
import { t, tf, type MessageKey } from '@pfm/i18n';
import { codeLabel } from '@/logic/labels';
import { formatMoney, localToday, parseAmountInput } from '@/logic/format';
import { useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ErrorNote, useActionError } from '@/components/actionError';
import {
  Button,
  Card,
  Choice,
  Field,
  MultiChoice,
  OptionCards,
  ProgressBar,
  Screen,
  SegmentBar,
  T,
} from '@/components/ui';
import {
  budgetAction,
  categoryChanges,
  categoryChips,
  dailyEstimate,
  firstTxnKey,
  INTRO_SAMPLES,
  isOptionalStep,
  nextStep,
  parseRefs,
  prevStep,
  SEGMENT_TOTAL,
  segmentIndex,
  txnAction,
  type OnboardingRefs,
} from '@/logic/onboardingVm';
import { useRuntime } from '@/runtime/AppRuntime';
import { loadOnboardingRefs, saveOnboardingRefs } from '@/runtime/onboardingPref';
import { MIN_TOUCH } from '@/theme';
import { categoryOption } from '@/logic/categoryStyle';

/** Lỗi theo từng ô nhập (hiện đúng dưới ô gây lỗi). */
type Errs = Partial<Record<'name' | 'balance' | 'budget' | 'amount' | 'category', MessageKey>>;

export default function Onboarding() {
  const router = useRouter();
  const { cfg, ledger, plan, repos, userId, onboarding, setOnboarding, bump } = useRuntime();
  const guard = useActionError();
  const step = typeof onboarding === 'number' ? onboarding : 0;
  const [page, setPage] = useState(0); // 3 trang giới thiệu (ONB-01)
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'cash' | 'bank' | 'ewallet'>('cash');
  const [opening, setOpening] = useState('0');
  const [errs, setErrs] = useState<Errs>({});
  const [refs, setRefs] = useState<OnboardingRefs>({});
  const [refsReady, setRefsReady] = useState(false);
  const prefilled = useRef(false);
  const [skip, setSkip] = useState<string[]>(); // danh mục bị bỏ chọn; chưa chạm = theo mặc định cấu hình
  const [budgetText, setBudgetText] = useState('');
  const [txnType, setTxnType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [catId, setCatId] = useState<string>();
  const [accId, setAccId] = useState<string>();

  const accounts = repos?.listAccounts().filter((a) => !a.archived) ?? [];
  const cats = repos?.listCategories() ?? []; // gồm cả danh mục đã lưu trữ để chọn lại được
  const exp = cfg.currencies.find((c) => c.code === cfg.baseCurrency)?.exponent ?? 0;
  const ym = localToday(new Date()).slice(0, 7);
  const { chips, initialSkipIds } = categoryChips(
    cats,
    cfg.defaultCategories,
    (c) => codeLabel('category.default', c),
    refs.categoriesApplied === true,
  );
  const skipIds = skip ?? initialSkipIds;
  const selectedChips = chips.filter((c) => !skipIds.includes(c.id));
  // Đổi bước thì xóa lỗi của bước trước (cả lỗi theo ô lẫn lỗi chung).
  const go = (i: number) => {
    setErrs({});
    guard.clear();
    setOnboarding(i);
  };
  const next = () => go(nextStep(step));
  const m = (v: number) => formatMoney(v, cfg.baseCurrency, cfg);
  const toText = (minor: number) => String(minor / 10 ** exp).replace('.', ',');
  const clearErr = (k: keyof Errs) => setErrs((e) => ({ ...e, [k]: undefined }));
  const patchRefs = (p: Partial<OnboardingRefs>) => {
    const n = { ...refs, ...p };
    setRefs(n);
    if (userId) void saveOnboardingRefs(userId, JSON.stringify(n));
  };

  // Dữ liệu đã ghi ở lần trước (kể cả trước khi tắt app): lấy từ CSDL, không dựa vào cờ trong bộ nhớ.
  const existingBudget = repos?.listBudgets().find((b) => b.month === ym && b.scope === 'total');
  const rev = refs.txnRev ?? 0;
  const firstTxn = userId ? repos?.findTxnByKey(firstTxnKey(userId, rev)) : undefined;
  const liveTxn = firstTxn && !firstTxn.deletedAt ? firstTxn : undefined;

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    void loadOnboardingRefs(userId).then((raw) => {
      if (!alive) return;
      setRefs(parseRefs(raw));
      setRefsReady(true);
    });
    return () => {
      alive = false;
    };
  }, [userId]);
  // Điền sẵn các ô từ dữ liệu đã lưu, một lần sau khi đọc xong tham chiếu.
  useEffect(() => {
    if (!refsReady || prefilled.current || !repos) return;
    prefilled.current = true;
    if (existingBudget) setBudgetText(toText(existingBudget.amountMinor));
    if (liveTxn?.type === 'expense' || liveTxn?.type === 'income') {
      setTxnType(liveTxn.type);
      setAmount(toText(liveTxn.amountMinor));
      setCatId(liveTxn.categoryId);
      setAccId(liveTxn.accountId);
    }
  }, [refsReady, repos]);

  const saveAccount = () => {
    if (accounts.length > 0) return next(); // đã tạo từ lần trước
    const v = parseAmountInput(opening, exp);
    const e: Errs = {};
    if (!name.trim()) e.name = 'account.error.name';
    if (v === null) e.balance = 'error.amount_format';
    if (e.name || e.balance || v === null) return setErrs(e);
    setErrs({});
    if (guard.run(() => ledger?.createAccount({ name, kind, currency: cfg.baseCurrency, openingMinor: v }))) {
      bump();
      next();
    }
  };
  const saveCategories = () => {
    // Bỏ chọn → lưu trữ (không xóa cứng); chọn lại → khôi phục. Chỉ ghi phần thay đổi nên lưu lặp là an toàn.
    const { archive, restore } = categoryChanges(chips, skipIds);
    const ok = guard.run(() => {
      archive.forEach((id) => ledger?.editCategory(id, { archived: true }));
      restore.forEach((id) => ledger?.editCategory(id, { archived: false }));
    });
    if (ok) {
      patchRefs({ categoriesApplied: true });
      bump();
      next();
    }
  };
  const budgetMinor = parseAmountInput(budgetText, exp);
  const saveBudget = () => {
    if (budgetMinor === null || budgetMinor === 0) return setErrs({ budget: 'error.amount_zero' });
    setErrs({});
    const act = budgetAction(existingBudget?.amountMinor, budgetMinor);
    if (act === 'none') return next();
    const ok = guard.run(() =>
      plan?.saveBudget({
        ...(existingBudget ? { id: existingBudget.id } : {}),
        month: existingBudget?.month ?? ym,
        amountMinor: budgetMinor,
        scope: 'total',
      }),
    );
    if (ok) {
      bump();
      next();
    }
  };
  const txnCats = cats.filter((c) => !c.archived && c.type === txnType);
  const txnAccId = accId ?? accounts[0]?.id;
  const saveTxn = () => {
    const v = parseAmountInput(amount, exp);
    if (v === null || v === 0) return setErrs({ amount: 'error.amount_zero' });
    if (!catId || !txnAccId) return setErrs({ category: 'error.category_missing' });
    setErrs({});
    if (!userId || !ledger || !repos) return;
    const act = txnAction(liveTxn, { type: txnType, amountMinor: v, categoryId: catId, accountId: txnAccId });
    if (act === 'none') return next();
    let newRev = rev;
    const ok = guard.run(() =>
      repos.atomic(() => {
        if (act === 'edit' && liveTxn) {
          ledger.editTxn(liveTxn.id, { amountMinor: v, categoryId: catId, accountId: txnAccId }, liveTxn.version);
          return;
        }
        // Đổi loại thu/chi: xóa mềm bản cũ rồi tạo bản mới với khóa mới (khóa cũ đã gắn với bản bị xóa).
        if (act === 'replace' && liveTxn) {
          ledger.deleteTxn(liveTxn.id, liveTxn.version);
          newRev = rev + 1;
        } else if (firstTxn?.deletedAt) newRev = rev + 1;
        ledger.createTxn({
          type: txnType,
          accountId: txnAccId,
          categoryId: catId,
          amountMinor: v,
          date: localToday(new Date()),
          idempotencyKey: firstTxnKey(userId, newRev),
        });
      }),
    );
    if (ok) {
      if (newRev !== rev) patchRefs({ txnRev: newRev });
      bump();
      next();
    }
  };
  const finish = () => {
    setOnboarding('done');
    router.replace('/(tabs)/home');
  };

  const back = step > 0 ? <Button kind="secondary" label={t('common.back')} onPress={() => go(prevStep(step))} /> : null;
  const later = isOptionalStep(step) ? <Button kind="secondary" label={t('onboarding.later')} onPress={next} /> : null;
  const skipLink = (onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('onboarding.skip')}
      onPress={onPress}
      style={{ minHeight: MIN_TOUCH, minWidth: MIN_TOUCH, justifyContent: 'center', alignItems: 'flex-end' }}
    >
      <T color="primary">{t('onboarding.skip')}</T>
    </Pressable>
  );
  const seg = segmentIndex(step);
  const row = { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' } as const;

  return (
    <Screen>
      {seg !== null && <SegmentBar total={SEGMENT_TOTAL} current={seg} />}
      {step === 0 && (
        <View style={row}>
          <T v="secondary" color="inkTertiary">{tf('onboarding.intro.counter', { n: page + 1 })}</T>
          {skipLink(() => go(1))}
        </View>
      )}
      {isOptionalStep(step) && (
        <View style={row}>
          <T v="label" color="inkSecondary">{t('onboarding.optional')}</T>
          {skipLink(next)}
        </View>
      )}

      {step === 0 && (
        <>
          <IntroArt page={page} m={m} />
          <T v="pageTitle" accessibilityRole="header">{t(`onboarding.intro.${page}.title` as MessageKey)}</T>
          <T color="inkSecondary">{t(`onboarding.intro.${page}.body` as MessageKey)}</T>
          <Button
            label={page < 2 ? t('onboarding.next') : t('onboarding.start')}
            onPress={() => (page < 2 ? setPage(page + 1) : next())}
          />
          {page > 0 && <Button kind="secondary" label={t('common.back')} onPress={() => setPage(page - 1)} />}
        </>
      )}

      {step === 1 && (
        <>
          <T v="pageTitle" accessibilityRole="header">{t('onboarding.account.title')}</T>
          <T color="inkSecondary">{t('onboarding.account.body')}</T>
          {accounts.length > 0 ? (
            <Card>
              <T>{`${t('onboarding.account.created')}: ${accounts.map((a) => a.name).join(', ')}`}</T>
            </Card>
          ) : (
            <>
              <OptionCards
                label={t('account.kind')}
                value={kind}
                onChange={setKind}
                options={(['cash', 'bank', 'ewallet'] as const).map((k) => ({
                  value: k,
                  title: t(`account.kind.${k}` as MessageKey),
                  hint: t(`onboarding.account.kind.${k}.hint` as MessageKey),
                }))}
              />
              <Field
                label={t('account.name')}
                value={name}
                onChangeText={(v) => {
                  setName(v);
                  clearErr('name');
                }}
                error={errs.name}
              />
              <Field
                label={t('onboarding.account.balance')}
                value={opening}
                onChangeText={(v) => {
                  setOpening(v);
                  clearErr('balance');
                }}
                keyboardType="decimal-pad"
                error={errs.balance}
              />
              <T v="secondary" color="inkTertiary">{t('onboarding.account.note')}</T>
            </>
          )}
          <ErrorNote error={guard.error} />
          <Button label={t('onboarding.next')} onPress={saveAccount} />
          {back}
        </>
      )}

      {step === 2 && (
        <>
          <T v="pageTitle" accessibilityRole="header">{t('onboarding.categories.title')}</T>
          <T color="inkSecondary">{t('onboarding.categories.body')}</T>
          <MultiChoice
            label={t('onboarding.categories.title')}
            options={chips.map((c) => categoryOption(c, cfg))}
            values={selectedChips.map((c) => c.id)}
            onChange={(vals) => setSkip(chips.filter((c) => !vals.includes(c.id)).map((c) => c.id))}
          />
          <T v="secondary" color="inkSecondary" accessibilityLiveRegion="polite">
            {tf('onboarding.categories.selected', { n: selectedChips.length })}
          </T>
          <ErrorNote error={guard.error} />
          <Button label={t('onboarding.next')} onPress={saveCategories} />
          {back}
        </>
      )}

      {step === 3 && (
        <>
          <T v="pageTitle" accessibilityRole="header">{t('onboarding.budget.title')}</T>
          <T color="inkSecondary">{t('onboarding.budget.body')}</T>
          <Field
            label={t('onboarding.budget.field')}
            value={budgetText}
            onChangeText={(v) => {
              setBudgetText(v);
              clearErr('budget');
            }}
            keyboardType="decimal-pad"
            error={errs.budget}
          />
          <Choice
            label={t('onboarding.budget.field')}
            value={budgetMinor === null ? undefined : String(budgetMinor)}
            onChange={(v) => setBudgetText(toText(Number(v)))}
            options={cfg.onboarding.budgetSuggestionsMinor.map((v) => ({ value: String(v), label: m(v) }))}
          />
          {budgetMinor !== null && budgetMinor > 0 && (
            <Card>
              <T v="secondary" color="inkSecondary">{t('onboarding.budget.daily')}</T>
              <T v="sectionTitle">{m(dailyEstimate(budgetMinor, ym, cfg.onboarding.dailyRoundMinor))}</T>
            </Card>
          )}
          <ErrorNote error={guard.error} />
          <Button label={t('onboarding.budget.save')} onPress={saveBudget} />
          {later}
          {back}
        </>
      )}

      {step === 4 && (
        <>
          <T v="pageTitle" accessibilityRole="header">{t('onboarding.txn.title')}</T>
          <T color="inkSecondary">{t('onboarding.txn.body')}</T>
          <Choice
            label={t('category.type')}
            value={txnType}
            onChange={(v) => {
              setTxnType(v);
              setCatId(undefined);
            }}
            options={[
              { value: 'expense', label: t('onboarding.txn.expense') },
              { value: 'income', label: t('onboarding.txn.income') },
            ]}
          />
          <Field
            label={t('txn.amount')}
            value={amount}
            onChangeText={(v) => {
              setAmount(v);
              clearErr('amount');
            }}
            keyboardType="decimal-pad"
            error={errs.amount}
          />
          <T v="label">{t('txn.category')}</T>
          <Choice
            value={catId}
            onChange={(v) => {
              setCatId(v);
              clearErr('category');
            }}
            options={txnCats.map((c) => categoryOption(c, cfg))}
          />
          {errs.category && (
            <T v="secondary" color="error" accessibilityLiveRegion="polite">
              {t(errs.category)}
            </T>
          )}
          <T v="label">{t('txn.account')}</T>
          <Choice value={txnAccId} onChange={setAccId} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          <ErrorNote error={guard.error} />
          <Button label={t('onboarding.txn.save')} onPress={saveTxn} />
          {later}
          {back}
        </>
      )}

      {step === 5 && (
        <>
          <T v="pageTitle" accessibilityRole="header">{t('onboarding.done.title')}</T>
          <T color="inkSecondary">{t('onboarding.done.body')}</T>
          <Summary
            rows={(() => {
              const acc = accounts[0];
              const bal = acc ? (ledger?.balances().get(acc.id) ?? 0) : 0;
              const bud = repos?.listBudgets().find((b) => b.month === ym && b.scope === 'total');
              const txns = repos?.listTxns().length ?? 0;
              return [
                ...(acc ? [{ label: tf('onboarding.done.account', { name: acc.name }), value: m(bal) }] : []),
                { label: t('onboarding.done.categories'), value: String(chips.filter((c) => !c.archived).length) },
                ...(bud ? [{ label: t('onboarding.done.budget'), value: m(bud.amountMinor) }] : []),
                ...(txns > 0 ? [{ label: t('onboarding.done.txns'), value: String(txns) }] : []),
              ];
            })()}
          />
          <Button label={t('onboarding.done.cta')} onPress={finish} />
          {back}
        </>
      )}
    </Screen>
  );
}

/** Khối tóm tắt "Thiết lập của bạn" (ONB-06). */
function Summary({ rows }: { rows: { label: string; value: string }[] }) {
  return (
    <Card>
      <T v="label" color="inkSecondary">{t('onboarding.done.summary')}</T>
      {rows.map((r) => (
        <View
          key={r.label}
          accessible
          accessibilityLabel={`${r.label}: ${r.value}`}
          style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}
        >
          <T>{r.label}</T>
          <T v="label">{r.value}</T>
        </View>
      ))}
    </Card>
  );
}

/** Minh họa ở trang giới thiệu (ONB-01): dữ liệu mẫu theo design, không phải dữ liệu người dùng. */
function IntroArt({ page, m }: { page: number; m: (v: number) => string }) {
  const s = INTRO_SAMPLES;
  if (page === 0)
    return (
      <Card>
        {s.txns.map((x) => (
          <View key={x.key} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}>
            <View>
              <T>{t(`onboarding.sample.${x.key}` as MessageKey)}</T>
              <T v="secondary" color="inkSecondary">{t(`onboarding.sample.${x.key}_meta` as MessageKey)}</T>
            </View>
            <T color={x.amountMinor < 0 ? 'expense' : 'income'}>{`${x.amountMinor < 0 ? '' : '+'}${m(x.amountMinor)}`}</T>
          </View>
        ))}
      </Card>
    );
  if (page === 1)
    return (
      <Card>
        {s.budgets.map((b) => {
          const pct = Math.round((b.usedMinor / b.limitMinor) * 100);
          return (
            <View key={b.key} style={{ gap: 4, paddingVertical: 8 }}>
              <T>{t(`category.default.${b.key === 'food' ? 'food' : 'shopping'}` as MessageKey)}</T>
              <ProgressBar pct={pct} color={pct >= 90 ? 'warning' : 'primary'} />
              <T v="secondary" color="inkSecondary">
                {pct >= 90
                  ? `${tf('onboarding.sample.near', { pct })} / ${m(b.limitMinor)}`
                  : `${t('onboarding.sample.spent')} ${m(b.usedMinor)} / ${m(b.limitMinor)}`}
              </T>
            </View>
          );
        })}
      </Card>
    );
  return (
    <Card>
      <T v="secondary" color="inkSecondary">{t('onboarding.sample.net')}</T>
      <T v="sectionTitle">{m(s.net.netMinor)}</T>
      <T v="secondary" color="inkSecondary">{`${t('onboarding.sample.assets')} ${m(s.net.assetMinor)} · ${t('onboarding.sample.debts')} ${m(s.net.debtMinor)}`}</T>
    </Card>
  );
}
