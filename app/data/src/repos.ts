/**
 * Mục đích: kho dữ liệu (repository) trên SqlDriver; MỌI truy vấn đều ràng buộc user_id (không truy cập chéo người dùng).
 * Quy tắc liên quan: GBR-001/002, TXN-BR-018, TXN-BR-022, TXN-EC-018 (khóa lạc quan), xóa mềm.
 * Phụ thuộc: ./driver, @pfm/domain.
 */
import { DomainError } from '@pfm/domain';
import type {
  Account,
  Asset,
  AssetValuation,
  LiabilityChange,
  Category,
  Contribution,
  FxRate,
  Goal,
  Budget,
  Liability,
  Occurrence,
  RecurringRule,
  Txn,
} from '@pfm/domain';
import type { SqlDriver, SqlValue } from './driver';

type Row = Record<string, SqlValue>;
const s = (v: SqlValue | undefined): string => String(v ?? '');
const n = (v: SqlValue | undefined): number => Number(v ?? 0);
const so = (v: SqlValue | undefined): string | undefined =>
  v === null || v === undefined ? undefined : String(v);
const no = (v: SqlValue | undefined): number | undefined =>
  v === null || v === undefined ? undefined : Number(v);
const audit = (r: Row) => ({
  version: n(r.version),
  createdAt: s(r.created_at),
  updatedAt: s(r.updated_at),
  deletedAt: so(r.deleted_at) ?? null,
});

export class Repos {
  constructor(
    private readonly db: SqlDriver,
    /** Người dùng đang đăng nhập; mọi thao tác chỉ trong phạm vi này. */
    readonly userId: string,
  ) {}

  /** Chạy nhiều thao tác trong một giao dịch DB (nguyên tử). */
  atomic<T>(fn: () => T): T {
    return this.db.transaction(fn);
  }

  // ---------- Tài khoản ----------
  insertAccount(a: Account): void {
    this.db.run(
      `INSERT INTO accounts (id,user_id,name,kind,currency,opening_minor,allow_negative,archived,version,created_at,updated_at,deleted_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        a.id,
        this.userId,
        a.name,
        a.kind,
        a.currency,
        a.openingMinor,
        a.allowNegative ? 1 : 0,
        a.archived ? 1 : 0,
        a.version,
        a.createdAt,
        a.updatedAt,
        a.deletedAt ?? null,
      ],
    );
  }
  listAccounts(): Account[] {
    return this.db
      .all<Row>(
        'SELECT * FROM accounts WHERE user_id=? AND deleted_at IS NULL ORDER BY created_at',
        [this.userId],
      )
      .map((r) => ({
        id: s(r.id),
        userId: s(r.user_id),
        name: s(r.name),
        kind: s(r.kind) as Account['kind'],
        currency: s(r.currency),
        openingMinor: n(r.opening_minor),
        allowNegative: n(r.allow_negative) === 1,
        archived: n(r.archived) === 1,
        ...audit(r),
      }));
  }
  /** Cập nhật tài khoản có kiểm tra phiên bản; sai phiên bản → version_conflict. */
  /** Tài khoản đang được chia sẻ cho nhóm gia đình không. */
  isAccountShared(accountId: string): boolean {
    return (
      this.db.all(
        'SELECT 1 FROM family_shared_accounts WHERE account_id=? AND unshared_at IS NULL',
        [accountId],
      ).length > 0
    );
  }

  /** Dừng chia sẻ một tài khoản (đánh dấu unshared_at, không xóa). */
  stopSharingAccount(accountId: string, nowIso: string): void {
    this.db.run(
      'UPDATE family_shared_accounts SET unshared_at=? WHERE account_id=? AND unshared_at IS NULL',
      [nowIso, accountId],
    );
  }

  updateAccount(a: Account, expectedVersion: number): void {
    const r = this.db.run(
      `UPDATE accounts SET name=?,opening_minor=?,allow_negative=?,archived=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND version=?`,
      [
        a.name,
        a.openingMinor,
        a.allowNegative ? 1 : 0,
        a.archived ? 1 : 0,
        a.updatedAt,
        a.id,
        this.userId,
        expectedVersion,
      ],
    );
    if (r.changes === 0) throw new DomainError('version_conflict');
  }

  // ---------- Danh mục ----------
  insertCategory(c: Category): void {
    this.db.run(
      `INSERT INTO categories (id,user_id,name,type,is_default,archived,version,created_at,updated_at,deleted_at,icon,color) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        c.id,
        c.userId,
        c.name,
        c.type,
        c.isDefault ? 1 : 0,
        c.archived ? 1 : 0,
        c.version,
        c.createdAt,
        c.updatedAt,
        c.deletedAt ?? null,
        c.icon ?? null,
        c.color ?? null,
      ],
    );
  }
  /** Danh mục mặc định (dùng chung) cộng danh mục của người dùng. */
  listCategories(): Category[] {
    return this.db
      .all<Row>(
        'SELECT * FROM categories WHERE (user_id IS NULL OR user_id=?) AND deleted_at IS NULL ORDER BY created_at',
        [this.userId],
      )
      .map((r) => ({
        id: s(r.id),
        userId: so(r.user_id) ?? null,
        name: s(r.name),
        type: s(r.type) as Category['type'],
        isDefault: n(r.is_default) === 1,
        archived: n(r.archived) === 1,
        ...(so(r.icon) ? { icon: s(r.icon) } : {}),
        ...(so(r.color) ? { color: s(r.color) } : {}),
        ...audit(r),
      }));
  }
  /** Gán kiểu cho danh mục mặc định chưa có (cùng tên và loại); không đổi phiên bản vì chỉ là hiển thị. */
  setDefaultCategoryStyle(name: string, type: string, icon: string, color: string): void {
    this.db.run(
      'UPDATE categories SET icon=?,color=? WHERE user_id=? AND is_default=1 AND icon IS NULL AND color IS NULL AND name=? AND type=? AND deleted_at IS NULL',
      [icon, color, this.userId, name, type],
    );
  }
  /** Đổi tên và/hoặc lưu trữ-khôi phục danh mục của người dùng; danh mục mặc định không đổi trực tiếp (CAT-BR-006). */
  /** Xóa mềm một danh mục mặc định chưa dùng (chỉ dùng khi khôi phục sao lưu để tránh trùng tên). */
  softDeleteCategory(id: string, nowIso: string): void {
    this.db.run(
      'UPDATE categories SET deleted_at=?,updated_at=?,version=version+1 WHERE id=? AND user_id=? AND deleted_at IS NULL',
      [nowIso, nowIso, id, this.userId],
    );
  }

  updateCategory(
    id: string,
    patch: { name?: string; archived?: boolean; icon?: string; color?: string },
    nowIso: string,
  ): void {
    const r = this.db.run(
      'UPDATE categories SET name=COALESCE(?,name),archived=COALESCE(?,archived),icon=COALESCE(?,icon),color=COALESCE(?,color),version=version+1,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL',
      [
        patch.name ?? null,
        patch.archived === undefined ? null : patch.archived ? 1 : 0,
        patch.icon ?? null,
        patch.color ?? null,
        nowIso,
        id,
        this.userId,
      ],
    );
    if (r.changes === 0) throw new DomainError('permission_denied');
  }
  archiveCategory(id: string, nowIso: string): void {
    const r = this.db.run(
      'UPDATE categories SET archived=1,version=version+1,updated_at=? WHERE id=? AND user_id=? AND is_default=0',
      [nowIso, id, this.userId],
    );
    if (r.changes === 0) throw new DomainError('permission_denied'); // danh mục mặc định không xóa trực tiếp (CAT-BR-006)
  }

  // ---------- Giao dịch ----------
  private txnParams(t: Txn): SqlValue[] {
    const b = {
      account: 'accountId' in t ? t.accountId : t.type === 'transfer' ? t.fromAccountId : null,
      to: t.type === 'transfer' ? t.toAccountId : null,
      cat: 'categoryId' in t ? (t.categoryId ?? null) : null,
      amt: 'amountMinor' in t ? t.amountMinor : null,
      toAmt: t.type === 'transfer' ? (t.toAmountMinor ?? null) : null,
      delta: t.type === 'adjustment' ? t.deltaMinor : null,
      reason: t.type === 'adjustment' ? t.reason : null,
      liab: t.type === 'debt_repayment' ? t.liabilityId : null,
      refOf: t.type === 'refund' ? (t.refundOfId ?? null) : null,
    };
    return [
      t.id,
      this.userId,
      t.type,
      b.account,
      b.to,
      b.cat,
      b.amt,
      b.toAmt,
      b.delta,
      b.reason,
      b.liab,
      b.refOf,
      t.date,
      t.description ?? null,
      t.idempotencyKey ?? null,
      t.recurringRuleId ?? null,
      t.createdBy ?? null,
      t.updatedBy ?? null,
      t.version,
      t.createdAt,
      t.updatedAt,
      t.deletedAt ?? null,
      t.feeOfId ?? null,
    ];
  }
  insertTxn(t: Txn): void {
    this.db.run(
      `INSERT INTO transactions (id,user_id,type,account_id,to_account_id,category_id,amount_minor,to_amount_minor,delta_minor,reason,liability_id,refund_of_id,
        txn_date,description,idempotency_key,recurring_rule_id,created_by,updated_by,version,created_at,updated_at,deleted_at,fee_of_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      this.txnParams(t),
    );
  }
  /** Tìm giao dịch theo khóa chống trùng (kể cả đã xóa mềm, để retry không tạo bản thứ hai). */
  findTxnByKey(key: string): Txn | undefined {
    const r = this.db.all<Row>('SELECT * FROM transactions WHERE user_id=? AND idempotency_key=?', [
      this.userId,
      key,
    ])[0];
    return r ? this.rowToTxn(r) : undefined;
  }
  getTxn(id: string): Txn | undefined {
    const r = this.db.all<Row>('SELECT * FROM transactions WHERE user_id=? AND id=?', [
      this.userId,
      id,
    ])[0];
    return r ? this.rowToTxn(r) : undefined;
  }
  /** Danh sách giao dịch chưa xóa (mới nhất trước); hỗ trợ lọc và phân trang (TXN-BR-020/021). */
  listTxns(
    f: {
      from?: string;
      to?: string;
      accountId?: string;
      type?: string;
      limit?: number;
      offset?: number;
    } = {},
    includeDeleted = false,
  ): Txn[] {
    const w = ['user_id=?'];
    const p: SqlValue[] = [this.userId];
    if (!includeDeleted) w.push('deleted_at IS NULL');
    if (f.from) {
      w.push('txn_date>=?');
      p.push(f.from);
    }
    if (f.to) {
      w.push('txn_date<=?');
      p.push(f.to);
    }
    if (f.type) {
      w.push('type=?');
      p.push(f.type);
    }
    if (f.accountId) {
      w.push('(account_id=? OR to_account_id=?)');
      p.push(f.accountId, f.accountId);
    }
    const lim = f.limit ? ` LIMIT ${Math.floor(f.limit)} OFFSET ${Math.floor(f.offset ?? 0)}` : '';
    return this.db
      .all<Row>(
        `SELECT * FROM transactions WHERE ${w.join(' AND ')} ORDER BY txn_date DESC, created_at DESC, id DESC${lim}`,
        p,
      )
      .map((r) => this.rowToTxn(r));
  }
  /** Cập nhật giao dịch với khóa lạc quan; ghi nhật ký thay đổi (TXN-BR-017). */
  updateTxn(t: Txn, expectedVersion: number): void {
    const before = this.getTxn(t.id);
    const r = this.db.run(
      `UPDATE transactions SET account_id=?,to_account_id=?,category_id=?,amount_minor=?,to_amount_minor=?,delta_minor=?,reason=?,liability_id=?,refund_of_id=?,
        txn_date=?,description=?,updated_by=?,version=?,updated_at=?,deleted_at=? WHERE id=? AND user_id=? AND version=?`,
      [
        ...(this.txnParams(t).slice(3, 13) as SqlValue[]),
        t.description ?? null,
        t.updatedBy ?? null,
        t.version,
        t.updatedAt,
        t.deletedAt ?? null,
        t.id,
        this.userId,
        expectedVersion,
      ],
    );
    if (r.changes === 0) throw new DomainError('version_conflict');
    this.audit('transaction', t.id, 'update', before, t, t.updatedAt, t.version);
  }
  audit(
    entity: string,
    entityId: string,
    action: string,
    before: unknown,
    after: unknown,
    at: string,
    version: number,
  ): void {
    this.db.run(
      'INSERT INTO audit_log (id,user_id,entity,entity_id,action,before_json,after_json,at) VALUES (?,?,?,?,?,?,?,?)',
      [
        `${entityId}:v${version}:${action}`,
        this.userId,
        entity,
        entityId,
        action,
        before === undefined ? null : JSON.stringify(before),
        after === undefined ? null : JSON.stringify(after),
        at,
      ],
    );
  }
  auditCount(entityId: string): number {
    return n(
      this.db.all<Row>('SELECT COUNT(*) AS c FROM audit_log WHERE user_id=? AND entity_id=?', [
        this.userId,
        entityId,
      ])[0]?.c,
    );
  }
  private rowToTxn(r: Row): Txn {
    const base = {
      id: s(r.id),
      userId: s(r.user_id),
      date: s(r.txn_date),
      description: so(r.description),
      idempotencyKey: so(r.idempotency_key),
      recurringRuleId: so(r.recurring_rule_id),
      feeOfId: so(r.fee_of_id),
      createdBy: so(r.created_by),
      updatedBy: so(r.updated_by),
      ...audit(r),
    };
    switch (s(r.type)) {
      case 'expense':
        return {
          ...base,
          type: 'expense',
          accountId: s(r.account_id),
          categoryId: s(r.category_id),
          amountMinor: n(r.amount_minor),
        };
      case 'income':
        return {
          ...base,
          type: 'income',
          accountId: s(r.account_id),
          categoryId: s(r.category_id),
          amountMinor: n(r.amount_minor),
        };
      case 'transfer':
        return {
          ...base,
          type: 'transfer',
          fromAccountId: s(r.account_id),
          toAccountId: s(r.to_account_id),
          amountMinor: n(r.amount_minor),
          toAmountMinor: no(r.to_amount_minor),
        };
      case 'refund':
        return {
          ...base,
          type: 'refund',
          accountId: s(r.account_id),
          amountMinor: n(r.amount_minor),
          refundOfId: so(r.refund_of_id),
          categoryId: so(r.category_id),
        };
      case 'adjustment':
        return {
          ...base,
          type: 'adjustment',
          accountId: s(r.account_id),
          deltaMinor: n(r.delta_minor),
          reason: s(r.reason),
        };
      case 'debt_repayment':
        return {
          ...base,
          type: 'debt_repayment',
          accountId: s(r.account_id),
          liabilityId: s(r.liability_id),
          amountMinor: n(r.amount_minor),
        };
      default:
        throw new Error(`unknown txn type ${s(r.type)}`);
    }
  }

  // ---------- Tỷ giá ----------
  saveRate(r: FxRate, id: string): void {
    this.db.run(
      'INSERT INTO fx_rates (id,user_id,from_currency,to_currency,rate,as_of,source) VALUES (?,?,?,?,?,?,?)',
      [id, this.userId, r.from, r.to, r.rate, r.asOf, r.source],
    );
  }
  listRates(): FxRate[] {
    return this.db
      .all<Row>('SELECT * FROM fx_rates WHERE user_id=? ORDER BY as_of, rowid', [this.userId])
      .map((r) => ({
        from: s(r.from_currency),
        to: s(r.to_currency),
        rate: s(r.rate),
        asOf: s(r.as_of),
        source: s(r.source) as FxRate['source'],
      }));
  }

  // ---------- Ngân sách, tài sản, nợ, mục tiêu ----------
  saveBudget(b: Budget, nowIso: string): void {
    this.db.run(
      `INSERT INTO budgets (id,user_id,month,amount_minor,scope_json,version,created_at,updated_at) VALUES (?,?,?,?,?,1,?,?)
       ON CONFLICT(id) DO UPDATE SET month=excluded.month,amount_minor=excluded.amount_minor,scope_json=excluded.scope_json,version=version+1,updated_at=excluded.updated_at
       WHERE budgets.user_id=excluded.user_id`,
      [b.id, this.userId, b.month, b.amountMinor, JSON.stringify(b.scope), nowIso, nowIso],
    );
  }
  listBudgets(): Budget[] {
    return this.db
      .all<Row>('SELECT * FROM budgets WHERE user_id=? AND deleted_at IS NULL', [this.userId])
      .map((r) => ({
        id: s(r.id),
        month: s(r.month),
        amountMinor: n(r.amount_minor),
        scope: JSON.parse(s(r.scope_json)) as Budget['scope'],
      }));
  }
  /** Xóa mềm ngân sách (không xóa cứng dữ liệu người dùng). */
  softDeleteBudget(id: string, nowIso: string): void {
    const r = this.db.run(
      'UPDATE budgets SET deleted_at=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL',
      [nowIso, nowIso, id, this.userId],
    );
    if (r.changes === 0) throw new DomainError('invalid_input', 'budget');
  }
  /** Đổi trạng thái mục tiêu (tạm dừng, lưu trữ, khôi phục). */
  setGoalStatus(id: string, status: Goal['status'], nowIso: string): void {
    const r = this.db.run(
      'UPDATE goals SET status=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL',
      [status, nowIso, id, this.userId],
    );
    if (r.changes === 0) throw new DomainError('invalid_input', 'goal');
  }
  /** Cập nhật tên, mục tiêu, hạn và trạng thái của mục tiêu (không đụng số đã có). */
  updateGoalFields(g: Goal, nowIso: string): void {
    const r = this.db.run(
      'UPDATE goals SET name=?,target_minor=?,target_date=?,status=?,version=version+1,updated_at=? WHERE id=? AND user_id=? AND deleted_at IS NULL',
      [g.name, g.targetMinor, g.targetDate ?? null, g.status, nowIso, g.id, this.userId],
    );
    if (r.changes === 0) throw new DomainError('invalid_input', 'goal');
  }
  insertAsset(a: Asset): void {
    this.db.run(
      `INSERT INTO assets (id,user_id,name,type,value_minor,currency,acquired_on,owned,version,created_at,updated_at,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        a.id,
        this.userId,
        a.name,
        a.type,
        a.valueMinor,
        a.currency,
        a.acquiredOn ?? null,
        a.owned ? 1 : 0,
        a.version,
        a.createdAt,
        a.updatedAt,
        a.deletedAt ?? null,
      ],
    );
  }
  listAssets(): Asset[] {
    return this.db
      .all<Row>('SELECT * FROM assets WHERE user_id=? AND deleted_at IS NULL', [this.userId])
      .map((r) => ({
        id: s(r.id),
        userId: s(r.user_id),
        name: s(r.name),
        type: s(r.type),
        valueMinor: n(r.value_minor),
        currency: s(r.currency),
        acquiredOn: so(r.acquired_on),
        owned: n(r.owned) === 1,
        ...audit(r),
      }));
  }
  insertLiability(l: Liability): void {
    this.db.run(
      `INSERT INTO liabilities (id,user_id,name,type,outstanding_minor,currency,annual_rate_pct,due_date,status,version,created_at,updated_at,deleted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        l.id,
        this.userId,
        l.name,
        l.type,
        l.outstandingMinor,
        l.currency,
        l.annualRatePct ?? null,
        l.dueDate ?? null,
        l.status,
        l.version,
        l.createdAt,
        l.updatedAt,
        l.deletedAt ?? null,
      ],
    );
    if (l.earlyFeePct !== undefined || l.payoffExtraMinor !== undefined)
      this.db.run(
        'UPDATE liabilities SET early_fee_pct=?,payoff_extra_minor=? WHERE id=? AND user_id=?',
        [l.earlyFeePct ?? null, l.payoffExtraMinor ?? null, l.id, this.userId],
      );
  }
  getLiability(id: string): Liability | undefined {
    return this.listLiabilities().find((l) => l.id === id);
  }
  listLiabilities(): Liability[] {
    return this.db
      .all<Row>('SELECT * FROM liabilities WHERE user_id=? AND deleted_at IS NULL', [this.userId])
      .map((r) => ({
        id: s(r.id),
        userId: s(r.user_id),
        name: s(r.name),
        type: s(r.type),
        outstandingMinor: n(r.outstanding_minor),
        currency: s(r.currency),
        annualRatePct: no(r.annual_rate_pct),
        dueDate: so(r.due_date),
        earlyFeePct: no(r.early_fee_pct),
        payoffExtraMinor: no(r.payoff_extra_minor),
        status: s(r.status) as Liability['status'],
        archived: n(r.archived) === 1,
        ...audit(r),
      }));
  }
  /** Cập nhật mọi trường sửa được của tài sản (khóa lạc quan). */
  updateAsset(a: Asset, expectedVersion: number): void {
    const r = this.db.run(
      'UPDATE assets SET name=?,type=?,value_minor=?,acquired_on=?,owned=?,version=?,updated_at=? WHERE id=? AND user_id=? AND version=? AND deleted_at IS NULL',
      [
        a.name,
        a.type,
        a.valueMinor,
        a.acquiredOn ?? null,
        a.owned ? 1 : 0,
        a.version,
        a.updatedAt,
        a.id,
        this.userId,
        expectedVersion,
      ],
    );
    if (r.changes === 0) throw new DomainError('version_conflict');
  }
  /** Cập nhật mọi trường sửa được của khoản nợ (khóa lạc quan). */
  updateLiabilityFull(l: Liability, expectedVersion: number): void {
    const r = this.db.run(
      'UPDATE liabilities SET name=?,type=?,outstanding_minor=?,annual_rate_pct=?,due_date=?,early_fee_pct=?,payoff_extra_minor=?,status=?,archived=?,version=?,updated_at=? WHERE id=? AND user_id=? AND version=? AND deleted_at IS NULL',
      [
        l.name,
        l.type,
        l.outstandingMinor,
        l.annualRatePct ?? null,
        l.dueDate ?? null,
        l.earlyFeePct ?? null,
        l.payoffExtraMinor ?? null,
        l.status,
        l.archived ? 1 : 0,
        l.version,
        l.updatedAt,
        l.id,
        this.userId,
        expectedVersion,
      ],
    );
    if (r.changes === 0) throw new DomainError('version_conflict');
  }
  insertAssetValuation(v: AssetValuation, id: string, nowIso: string): void {
    this.db.run(
      'INSERT INTO asset_valuations (id,user_id,asset_id,as_of,value_minor,note,kind,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [id, this.userId, v.assetId, v.asOf, v.valueMinor, v.note ?? null, v.kind, nowIso],
    );
  }
  /** Lịch sử định giá, cũ → mới theo ngày hiệu lực rồi thời điểm ghi; mặc định bỏ bản đã hủy. */
  listAssetValuations(
    assetId?: string,
    includeVoided = false,
  ): (AssetValuation & { voidedAt?: string | null })[] {
    return this.db
      .all<Row>(
        `SELECT * FROM asset_valuations WHERE user_id=?${includeVoided ? '' : ' AND voided_at IS NULL'} ORDER BY as_of, created_at, rowid`,
        [this.userId],
      )
      .filter((r) => !assetId || s(r.asset_id) === assetId)
      .map((r) => ({
        id: s(r.id),
        ...(includeVoided ? { voidedAt: r.voided_at === null ? null : so(r.voided_at) } : {}),
        assetId: s(r.asset_id),
        asOf: s(r.as_of),
        valueMinor: n(r.value_minor),
        note: so(r.note),
        kind: s(r.kind) as AssetValuation['kind'],
      }));
  }
  insertLiabilityChange(c: LiabilityChange, id: string, nowIso: string): void {
    this.db.run(
      'INSERT INTO liability_changes (id,user_id,liability_id,as_of,outstanding_minor,kind,reason,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [
        id,
        this.userId,
        c.liabilityId,
        c.asOf,
        c.outstandingMinor,
        c.kind,
        c.reason ?? null,
        nowIso,
      ],
    );
  }
  /** Hủy một bản ghi định giá (đánh dấu, không xóa); trả false nếu không có hoặc đã hủy. */
  voidAssetValuation(id: string, nowIso: string): boolean {
    return (
      this.db.run(
        'UPDATE asset_valuations SET voided_at=? WHERE id=? AND user_id=? AND voided_at IS NULL',
        [nowIso, id, this.userId],
      ).changes > 0
    );
  }
  /** Hủy một bản ghi thay đổi dư nợ (đánh dấu, không xóa); trả false nếu không có hoặc đã hủy. */
  voidLiabilityChange(id: string, nowIso: string): boolean {
    return (
      this.db.run(
        'UPDATE liability_changes SET voided_at=? WHERE id=? AND user_id=? AND voided_at IS NULL',
        [nowIso, id, this.userId],
      ).changes > 0
    );
  }
  listLiabilityChanges(
    liabilityId?: string,
    includeVoided = false,
  ): (LiabilityChange & { voidedAt?: string | null })[] {
    return this.db
      .all<Row>(
        `SELECT * FROM liability_changes WHERE user_id=?${includeVoided ? '' : ' AND voided_at IS NULL'} ORDER BY as_of, created_at, rowid`,
        [this.userId],
      )
      .filter((r) => !liabilityId || s(r.liability_id) === liabilityId)
      .map((r) => ({
        id: s(r.id),
        ...(includeVoided ? { voidedAt: r.voided_at === null ? null : so(r.voided_at) } : {}),
        liabilityId: s(r.liability_id),
        asOf: s(r.as_of),
        outstandingMinor: n(r.outstanding_minor),
        kind: s(r.kind) as LiabilityChange['kind'],
        reason: so(r.reason),
      }));
  }
  updateLiability(l: Liability, expectedVersion: number): void {
    const r = this.db.run(
      'UPDATE liabilities SET outstanding_minor=?,status=?,version=?,updated_at=? WHERE id=? AND user_id=? AND version=?',
      [l.outstandingMinor, l.status, l.version, l.updatedAt, l.id, this.userId, expectedVersion],
    );
    if (r.changes === 0) throw new DomainError('version_conflict');
  }
  insertGoal(g: Goal, nowIso: string): void {
    this.db.run(
      `INSERT INTO goals (id,user_id,name,target_minor,current_minor,target_date,status,milestones_json,version,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,1,?,?)`,
      [
        g.id,
        this.userId,
        g.name,
        g.targetMinor,
        g.currentMinor,
        g.targetDate ?? null,
        g.status,
        JSON.stringify(g.milestonesPct),
        nowIso,
        nowIso,
      ],
    );
  }
  listGoals(): Goal[] {
    return this.db
      .all<Row>('SELECT * FROM goals WHERE user_id=? AND deleted_at IS NULL', [this.userId])
      .map((r) => ({
        id: s(r.id),
        name: s(r.name),
        targetMinor: n(r.target_minor),
        currentMinor: n(r.current_minor),
        targetDate: so(r.target_date),
        status: s(r.status) as Goal['status'],
        milestonesPct: JSON.parse(s(r.milestones_json)) as number[],
      }));
  }
  /** Lưu mục tiêu và đóng góp trong cùng một giao dịch DB. */
  saveContribution(g: Goal, c: Contribution, id: string, nowIso: string): void {
    this.atomic(() => {
      this.db.run(
        'UPDATE goals SET current_minor=?,status=?,version=version+1,updated_at=? WHERE id=? AND user_id=?',
        [g.currentMinor, g.status, nowIso, g.id, this.userId],
      );
      this.db.run(
        'INSERT INTO goal_contributions (id,user_id,goal_id,contrib_date,amount_minor,created_at) VALUES (?,?,?,?,?,?)',
        [id, this.userId, c.goalId, c.date, c.amountMinor, nowIso],
      );
    });
  }
  /** Hủy một đóng góp (đánh dấu, không xóa) và ghi mục tiêu sau điều chỉnh trong cùng giao dịch DB. */
  voidContribution(contributionId: string, g: Goal, nowIso: string): void {
    this.atomic(() => {
      const r = this.db.run(
        'UPDATE goal_contributions SET voided_at=? WHERE id=? AND user_id=? AND goal_id=? AND voided_at IS NULL',
        [nowIso, contributionId, this.userId, g.id],
      );
      if (r.changes === 0) throw new DomainError('invalid_input', 'contribution');
      this.db.run(
        'UPDATE goals SET current_minor=?,status=?,version=version+1,updated_at=? WHERE id=? AND user_id=?',
        [g.currentMinor, g.status, nowIso, g.id, this.userId],
      );
    });
  }
  /** Đóng góp theo thứ tự thời gian; mặc định bỏ qua bản đã hủy, `includeVoided` dùng cho xuất dữ liệu. */
  listContributions(includeVoided = false): (Contribution & { voidedAt?: string | null })[] {
    return this.db
      .all<Row>(
        `SELECT * FROM goal_contributions WHERE user_id=?${includeVoided ? '' : ' AND voided_at IS NULL'} ORDER BY contrib_date, created_at, id`,
        [this.userId],
      )
      .map((r) => ({
        id: s(r.id),
        ...(includeVoided ? { voidedAt: r.voided_at === null ? null : s(r.voided_at) } : {}),
        goalId: s(r.goal_id),
        date: s(r.contrib_date),
        amountMinor: n(r.amount_minor),
      }));
  }

  // ---------- Định kỳ ----------
  saveRule(r: RecurringRule, nowIso: string): void {
    this.db.run(
      `INSERT INTO recurring_rules (id,user_id,name,kind,amount_minor,category_id,account_id,frequency,interval_n,start_date,end_date,mode,status,processed_through,liability_id,version,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,?,?)
       ON CONFLICT(id) DO UPDATE SET name=excluded.name,amount_minor=excluded.amount_minor,category_id=excluded.category_id,account_id=excluded.account_id,
        frequency=excluded.frequency,interval_n=excluded.interval_n,start_date=excluded.start_date,end_date=excluded.end_date,mode=excluded.mode,status=excluded.status,
        processed_through=excluded.processed_through,liability_id=excluded.liability_id,version=recurring_rules.version+1,updated_at=excluded.updated_at WHERE recurring_rules.user_id=excluded.user_id`,
      [
        r.id,
        this.userId,
        r.name,
        r.kind,
        r.amountMinor,
        r.categoryId,
        r.accountId,
        r.frequency,
        r.interval,
        r.startDate,
        r.endDate ?? null,
        r.mode,
        r.status,
        r.processedThrough,
        r.liabilityId ?? null,
        nowIso,
        nowIso,
      ],
    );
  }
  listRules(): RecurringRule[] {
    return this.db
      .all<Row>('SELECT * FROM recurring_rules WHERE user_id=? AND deleted_at IS NULL', [
        this.userId,
      ])
      .map((r) => ({
        id: s(r.id),
        userId: s(r.user_id),
        name: s(r.name),
        kind: s(r.kind) as RecurringRule['kind'],
        amountMinor: n(r.amount_minor),
        categoryId: s(r.category_id),
        accountId: s(r.account_id),
        frequency: s(r.frequency) as RecurringRule['frequency'],
        interval: n(r.interval_n),
        startDate: s(r.start_date),
        endDate: so(r.end_date),
        mode: s(r.mode) as RecurringRule['mode'],
        status: s(r.status) as RecurringRule['status'],
        processedThrough: so(r.processed_through) ?? null,
        liabilityId: so(r.liability_id),
      }));
  }
  saveOccurrence(o: Occurrence): void {
    this.db.run(
      `INSERT INTO recurring_occurrences (rule_id,user_id,due_date,status,snapshot_json,failure,txn_id) VALUES (?,?,?,?,?,?,?)
       ON CONFLICT(rule_id,due_date) DO UPDATE SET status=excluded.status,failure=excluded.failure,txn_id=excluded.txn_id`,
      [
        o.ruleId,
        this.userId,
        o.dueDate,
        o.status,
        JSON.stringify(o.snapshot),
        o.failure ?? null,
        o.txnId ?? null,
      ],
    );
  }
  listOccurrences(): Occurrence[] {
    return this.db
      .all<Row>('SELECT * FROM recurring_occurrences WHERE user_id=? ORDER BY due_date', [
        this.userId,
      ])
      .map((r) => ({
        ruleId: s(r.rule_id),
        dueDate: s(r.due_date),
        status: s(r.status) as Occurrence['status'],
        snapshot: JSON.parse(s(r.snapshot_json)) as Occurrence['snapshot'],
        failure: so(r.failure),
        txnId: so(r.txn_id),
      }));
  }
}
