/**
 * Mục đích: khôi phục dữ liệu từ bản sao lưu JSON do `exportUserData` tạo (AUD-01).
 * Cách làm: GỘP theo mã — bản ghi đã có thì giữ nguyên (không ghi đè, không xóa), bản ghi thiếu được thêm lại
 * (kể cả bản đã xóa mềm/đã hủy có trong tệp). Toàn bộ trong một giao dịch DB: lỗi thì không thay đổi gì.
 * Quy tắc liên quan: không xóa cứng; dữ liệu luôn gán cho người dùng hiện tại (không tin `userId` trong tệp); tiền là số nguyên.
 * Giới hạn: bản xuất không chứa ngân sách/mục tiêu/quy tắc định kỳ/danh mục đã xóa mềm, nên không khôi phục được các mục đó.
 * Phụ thuộc: ./driver, ./repos, ./privacy.
 */
import { DomainError } from '@pfm/domain';
import type {
  Account,
  Asset,
  AssetValuation,
  Budget,
  Category,
  Contribution,
  FxRate,
  Goal,
  Liability,
  LiabilityChange,
  Occurrence,
  RecurringRule,
  Txn,
} from '@pfm/domain';
import type { SqlDriver } from './driver';
import { EXPORT_SCHEMA_VERSION } from './privacy';
import type { Repos } from './repos';

export const RESTORE_SECTIONS = [
  'accounts',
  'categories',
  'transactions',
  'budgets',
  'goals',
  'goalContributions',
  'assets',
  'assetValuations',
  'liabilities',
  'liabilityChanges',
  'recurringRules',
  'recurringOccurrences',
  'fxRates',
] as const;
export type RestoreSection = (typeof RESTORE_SECTIONS)[number];
export interface RestoreSummary {
  /** Từng nhóm: số bản ghi sẽ thêm (add) và số đã có sẵn nên giữ nguyên (skip). */
  counts: Record<RestoreSection, { add: number; skip: number }>;
  exportedAt?: string;
}

/** Mã lỗi khi tệp không dùng được; giao diện ánh xạ sang thông báo. */
export type RestoreError =
  'not_json' | 'not_backup' | 'newer_version' | 'corrupt' | 'conflict' | 'too_large';

/** Ràng buộc lấy từ cấu hình (không viết cứng): tệp vi phạm bị từ chối là `corrupt`. */
export interface RestoreRules {
  /** Mã tiền tệ được hỗ trợ; bỏ trống = không kiểm tra. */
  currencies?: string[];
  /** Độ dài tối đa tên tài khoản/danh mục; bỏ trống = không kiểm tra. */
  nameMaxLength?: number;
  /** Biểu tượng/màu danh mục được phép; giá trị ngoài danh sách bị bỏ (chỉ là hiển thị, không làm hỏng tệp). Bỏ trống = nhận mọi chuỗi. */
  categoryIcons?: string[];
  categoryColors?: string[];
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const fail = (code: RestoreError): never => {
  throw new DomainError('invalid_input', code);
};
const str = (v: unknown): string => (typeof v === 'string' && v !== '' ? v : fail('corrupt'));
const int = (v: unknown): number =>
  typeof v === 'number' && Number.isSafeInteger(v) ? v : fail('corrupt');
const intOpt = (v: unknown): number | undefined =>
  v === undefined || v === null ? undefined : int(v);
const strOpt = (v: unknown): string | undefined =>
  v === undefined || v === null ? undefined : str(v);
const oneOf = <T extends string>(v: unknown, allowed: readonly T[]): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fail('corrupt');
const nonNeg = (v: unknown): number => {
  const n = int(v);
  return n >= 0 ? n : fail('corrupt');
};
const pos = (v: unknown): number => {
  const n = int(v);
  return n > 0 ? n : fail('corrupt');
};
/** Ngày `YYYY-MM-DD` có thật (loại 2026-02-31, chữ tự do). */
const day = (v: unknown): string => {
  const x = str(v);
  const d = new Date(`${x}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(x) &&
    !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === x
    ? x
    : fail('corrupt');
};
const dayOpt = (v: unknown): string | undefined =>
  v === undefined || v === null ? undefined : day(v);
const month = (v: unknown): string => {
  const x = str(v);
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(x) ? x : fail('corrupt');
};
const ACCOUNT_KINDS = ['cash', 'bank', 'ewallet'] as const;
const CATEGORY_TYPES = ['income', 'expense'] as const;
const GOAL_STATUS = ['active', 'paused', 'archived', 'completed'] as const;
const LIAB_STATUS = ['active', 'settled'] as const;
const LIAB_KIND = ['initial', 'update', 'repayment', 'reversal'] as const;
const VAL_KIND = ['initial', 'update'] as const;
const FREQ = ['day', 'week', 'month', 'year'] as const;
const RULE_STATUS = ['active', 'paused', 'ended'] as const;
const RULE_MODE = ['ask', 'auto'] as const;
const RULE_KIND = ['income', 'expense', 'debt'] as const;
const OCC_STATUS = ['pending', 'recorded', 'auto_recorded', 'skipped'] as const;
const TXN_TYPES = [
  'expense',
  'income',
  'transfer',
  'adjustment',
  'refund',
  'debt_repayment',
] as const;

/** Phân tích văn bản JSON của tệp sao lưu; ném `invalid_input` kèm mã `RestoreError`. */
export function parseBackup(text: string, maxChars?: number): Rec {
  if (maxChars !== undefined && text.length > maxChars) return fail('too_large');
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return fail('not_json');
  }
  if (!isRec(v) || typeof v.schema !== 'number') return fail('not_backup');
  if (v.schema > EXPORT_SCHEMA_VERSION) return fail('newer_version');
  if (v.schema < 1) return fail('not_backup');
  return v;
}

function list(data: Rec, key: RestoreSection): Rec[] {
  const v = data[key];
  if (v === undefined) return [];
  if (!Array.isArray(v) || !v.every(isRec)) return fail('corrupt');
  return v;
}

const TABLE: Record<Exclude<RestoreSection, 'recurringOccurrences' | 'fxRates'>, string> = {
  accounts: 'accounts',
  categories: 'categories',
  transactions: 'transactions',
  budgets: 'budgets',
  goals: 'goals',
  goalContributions: 'goal_contributions',
  assets: 'assets',
  assetValuations: 'asset_valuations',
  liabilities: 'liabilities',
  liabilityChanges: 'liability_changes',
  recurringRules: 'recurring_rules',
};

const audit = (r: Rec) => ({
  version: intOpt(r.version) ?? 1,
  createdAt: str(r.createdAt),
  updatedAt: str(r.updatedAt ?? r.createdAt),
  deletedAt: strOpt(r.deletedAt) ?? null,
});

/**
 * Khôi phục (hoặc xem trước) dữ liệu từ tệp đã phân tích.
 * @param dryRun true: chỉ kiểm tra và đếm, không ghi
 * @returns số lượng thêm/giữ nguyên theo nhóm
 * @throws DomainError('invalid_input', RestoreError) khi tệp hỏng, tham chiếu thiếu, hoặc mã đã thuộc người dùng khác
 */
export function restoreUserData(
  db: SqlDriver,
  repos: Repos,
  userId: string,
  data: Rec,
  nowIso: string,
  dryRun = false,
  rules: RestoreRules = {},
): RestoreSummary {
  const cur = (v: unknown): string => {
    const c = str(v);
    return !rules.currencies || rules.currencies.includes(c) ? c : fail('corrupt');
  };
  const label = (v: unknown, max?: number): string => {
    const c = str(v);
    if (c.trim() === '' || (max !== undefined && c.trim().length > max)) fail('corrupt');
    return c;
  };
  const counts = Object.fromEntries(
    RESTORE_SECTIONS.map((k) => [k, { add: 0, skip: 0 }]),
  ) as RestoreSummary['counts'];

  /** true nếu bản ghi đã có (cùng người dùng); lỗi nếu mã thuộc người khác. */
  const exists = (section: keyof typeof TABLE, id: string): boolean => {
    const r = db.all<{ user_id: string | null }>(
      `SELECT user_id FROM ${TABLE[section]} WHERE id=?`,
      [id],
    )[0];
    if (!r) return false;
    if (r.user_id === userId || (section === 'categories' && r.user_id === null)) return true;
    return fail('conflict');
  };
  const known = (section: keyof typeof TABLE, ids: Set<string>) => (id: string) =>
    ids.has(id) || exists(section, id);

  const body = () => {
    const take = <T>(
      section: RestoreSection,
      rows: Rec[],
      idOf: (r: Rec) => string,
      has: (id: string) => boolean,
      add: (r: Rec) => T,
      save: (v: T) => void,
    ) => {
      const seen = new Set<string>();
      for (const r of rows) {
        const id = idOf(r);
        if (seen.has(id)) fail('corrupt');
        seen.add(id);
        if (has(id)) counts[section].skip++;
        else {
          const v = add(r);
          counts[section].add++;
          if (!dryRun) save(v);
        }
      }
      return seen;
    };

    const accIds = take(
      'accounts',
      list(data, 'accounts'),
      (r) => str(r.id),
      (id) => exists('accounts', id),
      (r): Account => ({
        id: str(r.id),
        userId,
        name: label(r.name, rules.nameMaxLength),
        kind: oneOf(r.kind, ACCOUNT_KINDS),
        currency: cur(r.currency),
        openingMinor: nonNeg(r.openingMinor),
        allowNegative: r.allowNegative === true,
        archived: r.archived === true,
        ...audit(r),
      }),
      (a) => repos.insertAccount(a),
    );
    const accOk = known('accounts', accIds);
    const accCur = new Map(list(data, 'accounts').map((r) => [str(r.id), str(r.currency)]));
    const currencyOf = (id: string): string =>
      accCur.get(id) ??
      db.all<{ currency: string }>('SELECT currency FROM accounts WHERE id=?', [id])[0]?.currency ??
      fail('corrupt');
    const txnIds = new Set(list(data, 'transactions').map((r) => str(r.id)));
    const liabFile = new Set(list(data, 'liabilities').map((r) => str(r.id)));

    // Danh mục mặc định dùng chung (userId null) đã có sẵn trên máy: chỉ khôi phục danh mục riêng của người dùng.
    const catRows = list(data, 'categories').filter((r) => r.userId !== null);
    // Máy mới: danh mục mặc định vừa được tạo sẵn (id khác) sẽ trùng tên với danh mục trong bản sao lưu. Danh mục mặc định chưa
    // được dùng ở đâu thì xóa mềm để không bị hai bản; đã được dùng thì giữ nguyên (người dùng tự lưu trữ).
    if (!dryRun) {
      const key = (type: string, name: string) => `${type}|${name.trim().toLowerCase()}`;
      const inBackup = new Set(catRows.map((r) => str(r.id)));
      const names = new Set(catRows.map((r) => key(str(r.type), str(r.name))));
      const used = (id: string) =>
        db.all('SELECT 1 FROM transactions WHERE category_id=? AND user_id=? LIMIT 1', [id, userId])
          .length > 0 ||
        db.all('SELECT 1 FROM recurring_rules WHERE category_id=? AND user_id=? LIMIT 1', [
          id,
          userId,
        ]).length > 0 ||
        db.all('SELECT 1 FROM budgets WHERE user_id=? AND scope_json LIKE ? LIMIT 1', [
          userId,
          `%${id}%`,
        ]).length > 0;
      for (const c of repos.listCategories())
        if (
          c.isDefault &&
          c.userId === userId &&
          !inBackup.has(c.id) &&
          names.has(key(c.type, c.name)) &&
          !used(c.id)
        )
          repos.softDeleteCategory(c.id, nowIso);
    }
    const catIds = take(
      'categories',
      catRows,
      (r) => str(r.id),
      (id) => exists('categories', id),
      (r): Category => ({
        id: str(r.id),
        userId,
        name: label(r.name, rules.nameMaxLength),
        type: oneOf(r.type, CATEGORY_TYPES),
        isDefault: r.isDefault === true,
        archived: r.archived === true,
        ...(typeof r.icon === 'string' && (rules.categoryIcons?.includes(r.icon) ?? true)
          ? { icon: r.icon }
          : {}),
        ...(typeof r.color === 'string' && (rules.categoryColors?.includes(r.color) ?? true)
          ? { color: r.color }
          : {}),
        ...audit(r),
      }),
      (c) => repos.insertCategory(c),
    );
    const catOk = (id: string) => catIds.has(id) || catExists(db, id);

    take(
      'transactions',
      list(data, 'transactions'),
      (r) => str(r.id),
      (id) => exists('transactions', id),
      (r): Txn => {
        const t = { ...r, userId } as unknown as Txn;
        const ty = oneOf(r.type, TXN_TYPES);
        day(r.date);
        audit(r);
        const acc = (k: string): string => {
          const id = str(r[k]);
          return accOk(id) ? id : fail('corrupt');
        };
        const txn = (k: string) => {
          if (r[k] == null) return;
          const id = str(r[k]);
          if (!txnIds.has(id) && !exists('transactions', id)) fail('corrupt');
        };
        const catRef = (required: boolean) => {
          if (r.categoryId == null) return required ? fail('corrupt') : undefined;
          if (!catOk(str(r.categoryId))) fail('corrupt');
        };
        switch (ty) {
          case 'expense':
          case 'income':
            acc('accountId');
            catRef(true);
            pos(r.amountMinor);
            break;
          case 'transfer': {
            const from = acc('fromAccountId');
            const to = acc('toAccountId');
            if (from === to) fail('corrupt');
            pos(r.amountMinor);
            // Khác tiền tệ thì bắt buộc có số tiền nhận; cùng tiền tệ thì không được có (CUR-BR-006).
            const cross = currencyOf(from) !== currencyOf(to);
            if (cross !== (r.toAmountMinor != null)) fail('corrupt');
            if (r.toAmountMinor != null) pos(r.toAmountMinor);
            break;
          }
          case 'refund':
            acc('accountId');
            pos(r.amountMinor);
            txn('refundOfId');
            catRef(r.refundOfId == null);
            break;
          case 'adjustment':
            acc('accountId');
            if (int(r.deltaMinor) === 0) fail('corrupt');
            label(r.reason);
            break;
          case 'debt_repayment': {
            acc('accountId');
            pos(r.amountMinor);
            const lid = str(r.liabilityId);
            if (!liabFile.has(lid) && !exists('liabilities', lid)) fail('corrupt');
            break;
          }
        }
        txn('feeOfId');
        if (r.idempotencyKey != null) {
          const dup = db.all(
            'SELECT 1 FROM transactions WHERE user_id=? AND idempotency_key=? AND id<>?',
            [userId, str(r.idempotencyKey), str(r.id)],
          );
          if (dup.length) delete (t as { idempotencyKey?: string }).idempotencyKey;
        }
        return t;
      },
      (t) => repos.insertTxn(t),
    );

    take(
      'budgets',
      list(data, 'budgets'),
      (r) => str(r.id),
      (id) => exists('budgets', id),
      (r): Budget => {
        if (!isRec(r.scope)) fail('corrupt');
        return {
          id: str(r.id),
          month: month(r.month),
          amountMinor: nonNeg(r.amountMinor),
          scope: r.scope as unknown as Budget['scope'],
        };
      },
      (b) => repos.saveBudget(b, nowIso),
    );

    const goalIds = take(
      'goals',
      list(data, 'goals'),
      (r) => str(r.id),
      (id) => exists('goals', id),
      (r): Goal => ({
        id: str(r.id),
        name: label(r.name),
        targetMinor: pos(r.targetMinor),
        currentMinor: nonNeg(r.currentMinor),
        targetDate: dayOpt(r.targetDate),
        status: oneOf(r.status, GOAL_STATUS),
        milestonesPct: Array.isArray(r.milestonesPct)
          ? r.milestonesPct.map((m) => (nonNeg(m) <= 100 ? nonNeg(m) : fail('corrupt')))
          : [],
      }),
      (g) => repos.insertGoal(g, nowIso),
    );
    const goalOk = known('goals', goalIds);
    take(
      'goalContributions',
      list(data, 'goalContributions'),
      (r) => str(r.id),
      (id) => exists('goalContributions', id),
      (r): Contribution & { id: string; voidedAt: string | null } => {
        if (!goalOk(str(r.goalId))) fail('corrupt');
        return {
          id: str(r.id),
          goalId: str(r.goalId),
          date: day(r.date),
          amountMinor: pos(r.amountMinor),
          voidedAt: strOpt(r.voidedAt) ?? null,
        };
      },
      (c) =>
        db.run(
          'INSERT INTO goal_contributions (id,user_id,goal_id,contrib_date,amount_minor,created_at,voided_at) VALUES (?,?,?,?,?,?,?)',
          [c.id, userId, c.goalId, c.date, c.amountMinor, nowIso, c.voidedAt],
        ),
    );

    const assetIds = take(
      'assets',
      list(data, 'assets'),
      (r) => str(r.id),
      (id) => exists('assets', id),
      (r): Asset => ({
        id: str(r.id),
        userId,
        name: label(r.name),
        type: str(r.type),
        valueMinor: nonNeg(r.valueMinor),
        currency: cur(r.currency),
        acquiredOn: dayOpt(r.acquiredOn),
        owned: r.owned !== false,
        ...audit(r),
      }),
      (a) => repos.insertAsset(a),
    );
    const assetOk = known('assets', assetIds);
    take(
      'assetValuations',
      list(data, 'assetValuations'),
      (r) => str(r.id),
      (id) => exists('assetValuations', id),
      (r): AssetValuation & { id: string; voidedAt: string | null } => {
        if (!assetOk(str(r.assetId))) fail('corrupt');
        return {
          id: str(r.id),
          assetId: str(r.assetId),
          asOf: day(r.asOf),
          valueMinor: nonNeg(r.valueMinor),
          note: strOpt(r.note),
          kind: oneOf(r.kind, VAL_KIND),
          voidedAt: strOpt(r.voidedAt) ?? null,
        };
      },
      (v) => {
        repos.insertAssetValuation(v, v.id, nowIso);
        if (v.voidedAt)
          db.run('UPDATE asset_valuations SET voided_at=? WHERE id=?', [v.voidedAt, v.id]);
      },
    );

    const liabIds = take(
      'liabilities',
      list(data, 'liabilities'),
      (r) => str(r.id),
      (id) => exists('liabilities', id),
      (r): Liability => ({
        id: str(r.id),
        userId,
        name: label(r.name),
        type: str(r.type),
        outstandingMinor: nonNeg(r.outstandingMinor),
        currency: cur(r.currency),
        annualRatePct: typeof r.annualRatePct === 'number' ? r.annualRatePct : undefined,
        dueDate: dayOpt(r.dueDate),
        earlyFeePct:
          typeof r.earlyFeePct === 'number' && r.earlyFeePct >= 0 && r.earlyFeePct <= 100
            ? r.earlyFeePct
            : undefined,
        payoffExtraMinor:
          Number.isInteger(r.payoffExtraMinor) && (r.payoffExtraMinor as number) > 0
            ? (r.payoffExtraMinor as number)
            : undefined,
        status: oneOf(r.status, LIAB_STATUS),
        archived: r.archived === true,
        ...audit(r),
      }),
      (l) => {
        repos.insertLiability(l);
        if (l.archived) db.run('UPDATE liabilities SET archived=1 WHERE id=?', [l.id]);
      },
    );
    const liabOk = known('liabilities', liabIds);
    take(
      'liabilityChanges',
      list(data, 'liabilityChanges'),
      (r) => str(r.id),
      (id) => exists('liabilityChanges', id),
      (r): LiabilityChange & { id: string; voidedAt: string | null } => {
        if (!liabOk(str(r.liabilityId))) fail('corrupt');
        return {
          id: str(r.id),
          liabilityId: str(r.liabilityId),
          asOf: day(r.asOf),
          outstandingMinor: nonNeg(r.outstandingMinor),
          kind: oneOf(r.kind, LIAB_KIND),
          reason: strOpt(r.reason),
          voidedAt: strOpt(r.voidedAt) ?? null,
        };
      },
      (c) => {
        repos.insertLiabilityChange(c, c.id, nowIso);
        if (c.voidedAt)
          db.run('UPDATE liability_changes SET voided_at=? WHERE id=?', [c.voidedAt, c.id]);
      },
    );

    const liabKnown = liabOk;
    /** Quy tắc trả nợ phải trỏ tới khoản nợ có trong bản sao lưu; loại khác không mang mã khoản nợ. */
    const ruleLiability = (r: Record<string, unknown>): string | undefined => {
      if (r.kind !== 'debt') return undefined;
      const id = str(r.liabilityId);
      return liabKnown(id) ? id : fail('corrupt');
    };
    const ruleIds = take(
      'recurringRules',
      list(data, 'recurringRules'),
      (r) => str(r.id),
      (id) => exists('recurringRules', id),
      (r): RecurringRule => {
        if (!accOk(str(r.accountId))) fail('corrupt');
        return {
          id: str(r.id),
          userId,
          name: label(r.name),
          kind: oneOf(r.kind, RULE_KIND),
          amountMinor: pos(r.amountMinor),
          categoryId: catOk(str(r.categoryId)) ? str(r.categoryId) : fail('corrupt'),
          accountId: str(r.accountId),
          frequency: oneOf(r.frequency, FREQ),
          interval: pos(r.interval),
          startDate: day(r.startDate),
          endDate: dayOpt(r.endDate),
          mode: oneOf(r.mode, RULE_MODE),
          status: oneOf(r.status, RULE_STATUS),
          processedThrough: dayOpt(r.processedThrough) ?? null,
          liabilityId: ruleLiability(r),
        };
      },
      (r) => repos.saveRule(r, nowIso),
    );
    const ruleOk = known('recurringRules', ruleIds);
    for (const r of list(data, 'recurringOccurrences')) {
      const ruleId = str(r.ruleId);
      const dueDate = day(r.dueDate);
      if (!ruleOk(ruleId) || !isRec(r.snapshot)) fail('corrupt');
      const has = db.all('SELECT 1 FROM recurring_occurrences WHERE rule_id=? AND due_date=?', [
        ruleId,
        dueDate,
      ]).length;
      if (has) counts.recurringOccurrences.skip++;
      else {
        counts.recurringOccurrences.add++;
        if (!dryRun)
          repos.saveOccurrence({
            ruleId,
            dueDate,
            status: oneOf(r.status, OCC_STATUS),
            snapshot: r.snapshot as unknown as Occurrence['snapshot'],
            failure: strOpt(r.failure),
            txnId: strOpt(r.txnId),
          });
      }
    }

    const haveRates = new Set(
      repos.listRates().map((x) => [x.from, x.to, x.asOf, x.source, x.rate].join('|')),
    );
    let i = 0;
    for (const r of list(data, 'fxRates')) {
      const rate: FxRate = {
        from: cur(r.from),
        to: cur(r.to),
        rate:
          /^\d+(\.\d+)?$/.test(str(r.rate)) && Number(r.rate) > 0 ? str(r.rate) : fail('corrupt'),
        asOf: day(r.asOf),
        source: oneOf(r.source, ['auto', 'manual'] as const),
      };
      const key = [rate.from, rate.to, rate.asOf, rate.source, rate.rate].join('|');
      if (haveRates.has(key)) counts.fxRates.skip++;
      else {
        haveRates.add(key);
        counts.fxRates.add++;
        if (!dryRun) repos.saveRate(rate, `restore-${nowIso}-${i++}-${userId}`);
      }
    }
  };

  // Xem trước: chạy cùng bộ kiểm tra nhưng không ghi gì.
  if (dryRun) body();
  else repos.atomic(body);
  return {
    counts,
    ...(typeof data.exportedAt === 'string' ? { exportedAt: data.exportedAt } : {}),
  };
}

function catExists(db: SqlDriver, id: string): boolean {
  return db.all('SELECT 1 FROM categories WHERE id=?', [id]).length > 0;
}
