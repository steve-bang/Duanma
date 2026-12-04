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
export type RestoreError = 'not_json' | 'not_backup' | 'newer_version' | 'corrupt' | 'conflict';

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

/** Phân tích văn bản JSON của tệp sao lưu; ném `invalid_input` kèm mã `RestoreError`. */
export function parseBackup(text: string): Rec {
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
): RestoreSummary {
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
        name: str(r.name),
        kind: str(r.kind) as Account['kind'],
        currency: str(r.currency),
        openingMinor: int(r.openingMinor),
        allowNegative: r.allowNegative === true,
        archived: r.archived === true,
        ...audit(r),
      }),
      (a) => repos.insertAccount(a),
    );
    const accOk = known('accounts', accIds);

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
        name: str(r.name),
        type: str(r.type) as Category['type'],
        isDefault: r.isDefault === true,
        archived: r.archived === true,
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
        const ty = str(r.type);
        if (
          !['expense', 'income', 'transfer', 'adjustment', 'refund', 'debt_repayment'].includes(ty)
        )
          fail('corrupt');
        str(r.date);
        audit(r);
        for (const k of ['accountId', 'toAccountId'] as const)
          if (r[k] != null && !accOk(str(r[k]))) fail('corrupt');
        if (r.categoryId != null && !catOk(str(r.categoryId))) fail('corrupt');
        for (const k of ['amountMinor', 'toAmountMinor']) if (r[k] != null) int(r[k]);
        if (r.deltaMinor != null) int(r.deltaMinor);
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
          month: str(r.month),
          amountMinor: int(r.amountMinor),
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
        name: str(r.name),
        targetMinor: int(r.targetMinor),
        currentMinor: int(r.currentMinor),
        targetDate: strOpt(r.targetDate),
        status: str(r.status) as Goal['status'],
        milestonesPct: Array.isArray(r.milestonesPct) ? r.milestonesPct.map(int) : [],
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
          date: str(r.date),
          amountMinor: int(r.amountMinor),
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
        name: str(r.name),
        type: str(r.type),
        valueMinor: int(r.valueMinor),
        currency: str(r.currency),
        acquiredOn: strOpt(r.acquiredOn),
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
          asOf: str(r.asOf),
          valueMinor: int(r.valueMinor),
          note: strOpt(r.note),
          kind: str(r.kind) as AssetValuation['kind'],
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
        name: str(r.name),
        type: str(r.type),
        outstandingMinor: int(r.outstandingMinor),
        currency: str(r.currency),
        annualRatePct: typeof r.annualRatePct === 'number' ? r.annualRatePct : undefined,
        dueDate: strOpt(r.dueDate),
        status: str(r.status) as Liability['status'],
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
          asOf: str(r.asOf),
          outstandingMinor: int(r.outstandingMinor),
          kind: str(r.kind) as LiabilityChange['kind'],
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
          name: str(r.name),
          kind: str(r.kind) as RecurringRule['kind'],
          amountMinor: int(r.amountMinor),
          categoryId: str(r.categoryId),
          accountId: str(r.accountId),
          frequency: str(r.frequency) as RecurringRule['frequency'],
          interval: int(r.interval),
          startDate: str(r.startDate),
          endDate: strOpt(r.endDate),
          mode: str(r.mode) as RecurringRule['mode'],
          status: str(r.status) as RecurringRule['status'],
          processedThrough: strOpt(r.processedThrough) ?? null,
        };
      },
      (r) => repos.saveRule(r, nowIso),
    );
    const ruleOk = known('recurringRules', ruleIds);
    for (const r of list(data, 'recurringOccurrences')) {
      const ruleId = str(r.ruleId);
      const dueDate = str(r.dueDate);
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
            status: str(r.status) as Occurrence['status'],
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
        from: str(r.from),
        to: str(r.to),
        rate: str(r.rate),
        asOf: str(r.asOf),
        source: str(r.source) as FxRate['source'],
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
