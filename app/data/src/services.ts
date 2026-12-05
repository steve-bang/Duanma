/**
 * Mục đích: dịch vụ ứng dụng — phối hợp domain và kho dữ liệu; đây là lớp DUY NHẤT UI gọi.
 * Quy tắc liên quan: GBR-014, TXN-BR-015..018/022, TXN-EC-008..010/016..018, ACC-BR-011/013, LIA-BR-010..012, REC-BR-003/008.
 * Phụ thuộc: ./repos, @pfm/domain, @pfm/config.
 */
import { currentPlan, type AppConfig } from '@pfm/config';
import {
  allBalances,
  applyEdit,
  applyPrincipalPayment,
  splitDebtPayment,
  buildTransferFee,
  assertCanCreateRule,
  confirmOccurrence,
  DomainError,
  dueDates,
  editRule,
  endRule,
  pauseRule,
  resumeRule,
  validateRule,
  processDue,
  skipOccurrence,
  softDelete,
  validateNewTxn,
  type Account,
  type Category,
  type ID,
  type LedgerCtx,
  type Liability,
  type Occurrence,
  type Frequency,
  type RuleKind,
  type RecurringRule,
  type Txn,
} from '@pfm/domain';
import type { Repos } from './repos';

type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;
/** Dữ liệu người dùng nhập để tạo giao dịch; id, thời gian, phiên bản do dịch vụ điền. */
export type NewTxn = DistributiveOmit<
  Txn,
  'id' | 'userId' | 'version' | 'createdAt' | 'updatedAt' | 'deletedAt'
>;

export interface Clock {
  now(): Date;
  /**
   * Ngày hôm nay (YYYY-MM-DD) theo múi giờ người dùng (GEC-009). Không cung cấp thì dùng ngày UTC.
   * Thiết bị phải cung cấp để người ở UTC+7 không bị coi "ngày mai/hôm qua" trong khoảng 00:00–07:00.
   */
  today?(): string;
}

export class LedgerService {
  constructor(
    private readonly repos: Repos,
    private readonly cfg: AppConfig,
    private readonly clock: Clock,
    private readonly newId: () => ID,
  ) {}

  private today(): string {
    return this.clock.today?.() ?? this.clock.now().toISOString().slice(0, 10);
  }
  private nowIso(): string {
    return this.clock.now().toISOString();
  }

  /** Tên không rỗng và không quá `nameMaxLength` ký tự. */
  private assertName(name: string): string {
    const n = name.trim();
    if (!n) throw new DomainError('invalid_input', 'name');
    if (n.length > this.cfg.nameMaxLength) throw new DomainError('name_too_long');
    return n;
  }

  /** Dựng ngữ cảnh kiểm tra; `exclude` loại một giao dịch khi đang sửa/khôi phục chính nó (và cho phép tài khoản/danh mục đã lưu trữ của nó). */
  private ctx(exclude?: ID, keep?: Txn): LedgerCtx {
    const accounts = this.repos.listAccounts();
    const txns = this.repos.listTxns().filter((t) => t.id !== exclude);
    const keepArchived = new Set<ID>();
    if (keep) {
      for (const k of ['accountId', 'fromAccountId', 'toAccountId', 'categoryId'] as const) {
        const v = (keep as unknown as Record<string, unknown>)[k];
        if (typeof v === 'string') keepArchived.add(v);
      }
    }
    return {
      keepArchived,
      accounts: new Map(accounts.map((a) => [a.id, a])),
      categories: new Map(this.repos.listCategories().map((c) => [c.id, c])),
      cfg: this.cfg,
      today: this.today(),
      balances: allBalances(accounts, txns),
      existing: txns,
    };
  }

  /** Tên tài khoản không trùng (không phân biệt hoa thường) với tài khoản khác chưa lưu trữ. */
  private assertUniqueAccountName(name: string, exceptId?: ID): void {
    const n = name.trim().toLowerCase();
    if (
      this.repos
        .listAccounts()
        .some((a) => a.id !== exceptId && !a.archived && a.name.trim().toLowerCase() === n)
    )
      throw new DomainError('duplicate_name');
  }

  /**
   * Tạo tài khoản. Số dư ban đầu >= 0 (ràng buộc ở DB); tài khoản cho phép âm (ví dụ thẻ tín dụng đang nợ) có thể nhập số âm:
   * khi đó tạo với số dư 0 rồi ghi một khoản điều chỉnh có lý do `openingReason` (mặc định "opening") để số dư đúng và truy vết được.
   */
  createAccount(
    input: Pick<Account, 'name' | 'kind' | 'currency' | 'openingMinor'> & {
      allowNegative?: boolean;
      openingReason?: string;
    },
  ): Account {
    this.assertName(input.name);
    if (!Number.isInteger(input.openingMinor)) throw new DomainError('amount_negative');
    if (input.openingMinor < 0 && !input.allowNegative) throw new DomainError('amount_negative');
    this.assertUniqueAccountName(input.name);
    const now = this.nowIso();
    const debt = input.openingMinor < 0 ? input.openingMinor : 0;
    const a: Account = {
      id: this.newId(),
      userId: this.repos.userId,
      name: input.name.trim(),
      kind: input.kind,
      currency: input.currency,
      openingMinor: Math.max(0, input.openingMinor),
      allowNegative: input.allowNegative ?? false,
      archived: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.repos.atomic(() => {
      this.repos.insertAccount(a);
      if (debt !== 0)
        this.createTxn({
          type: 'adjustment',
          accountId: a.id,
          deltaMinor: debt,
          reason: input.openingReason ?? 'opening',
          date: this.today(),
        });
    });
    return a;
  }

  /**
   * Nhập tỷ giá thủ công: 1 đơn vị `from` = `rateText` đơn vị tiền tệ gốc, hiệu lực từ hôm nay (CUR-BR-003).
   * @param rateText chuỗi thập phân dùng dấu chấm, ví dụ "25380.5"; phải > 0
   * @throws DomainError invalid_input nếu tiền tệ không hợp lệ/trùng tiền tệ gốc hoặc tỷ giá sai
   */
  setManualRate(from: string, rateText: string): void {
    const known = this.cfg.currencies.some((c) => c.code === from);
    if (!known || from === this.cfg.baseCurrency)
      throw new DomainError('invalid_input', 'currency');
    if (!/^\d+(\.\d+)?$/.test(rateText) || Number(rateText) <= 0)
      throw new DomainError('invalid_input', 'rate');
    this.repos.saveRate(
      { from, to: this.cfg.baseCurrency, rate: rateText, asOf: this.today(), source: 'manual' },
      this.newId(),
    );
  }

  /**
   * Hệ quả của việc lưu trữ một tài khoản, để giao diện cảnh báo trước: số dư còn lại (rời khỏi "Tổng số dư" nhưng vẫn nằm trong
   * tài sản ròng), số quy tắc định kỳ đang chạy dùng tài khoản này (sẽ không ghi được nữa), và có đang chia sẻ cho gia đình không.
   */
  archiveImpact(id: ID): { balanceMinor: number; activeRules: number; shared: boolean } {
    return {
      balanceMinor: this.balances().get(id) ?? 0,
      activeRules: this.repos.listRules().filter((r) => r.accountId === id && r.status === 'active')
        .length,
      shared: this.repos.isAccountShared(id),
    };
  }

  /**
   * Lưu trữ / bỏ lưu trữ tài khoản; lịch sử giữ nguyên (ACC-BR-008..010, 013). Lưu trữ thì dừng chia sẻ gia đình
   * (người khác không còn thấy số dư của tài khoản đã ẩn); bỏ lưu trữ không tự chia sẻ lại. Bỏ lưu trữ không được trùng tên.
   */
  setAccountArchived(id: ID, archived: boolean): void {
    const a = this.repos.listAccounts().find((x) => x.id === id);
    if (!a) throw new DomainError('account_missing');
    if (!archived) this.assertUniqueAccountName(a.name, a.id);
    this.repos.atomic(() => {
      this.repos.updateAccount({ ...a, archived, updatedAt: this.nowIso() }, a.version);
      if (archived) this.repos.stopSharingAccount(id, this.nowIso());
    });
  }

  /** Tài khoản đã có giao dịch (kể cả chuyển đến/đi) hay chưa — quyết định có sửa được số dư ban đầu không. */
  accountHasTxns(id: ID): boolean {
    return this.repos
      .listTxns()
      .some((t) =>
        t.type === 'transfer' ? t.fromAccountId === id || t.toAccountId === id : t.accountId === id,
      );
  }

  /**
   * Hệ quả của việc lưu trữ danh mục, để giao diện cảnh báo: số quy tắc định kỳ đang chạy và số ngân sách dùng danh mục này.
   * Lưu trữ không xóa gì; định kỳ dùng danh mục đã lưu trữ sẽ không ghi được (`category_archived`).
   */
  categoryImpact(id: ID): { activeRules: number; budgets: number } {
    return {
      activeRules: this.repos
        .listRules()
        .filter((r) => r.categoryId === id && r.status === 'active').length,
      budgets: this.repos.listBudgets().filter((b) => JSON.stringify(b.scope).includes(id)).length,
    };
  }

  /** Tên danh mục không trùng (không phân biệt hoa thường) trong cùng loại, chỉ xét danh mục chưa lưu trữ. */
  private assertUniqueCategoryName(name: string, type: Category['type'], exceptId?: ID): void {
    const n = name.trim().toLowerCase();
    if (
      this.repos
        .listCategories()
        .some(
          (c) =>
            c.id !== exceptId &&
            !c.archived &&
            c.type === type &&
            c.name.trim().toLowerCase() === n,
        )
    )
      throw new DomainError('duplicate_name');
  }

  /** Sửa tên hoặc lưu trữ/khôi phục danh mục; lịch sử giao dịch giữ nguyên tham chiếu (CAT-BR). */
  editCategory(
    id: ID,
    patch: { name?: string; archived?: boolean; icon?: string; color?: string },
  ): void {
    const c = this.repos.listCategories().find((x) => x.id === id);
    if (!c) throw new DomainError('invalid_input', 'category');
    // Danh mục mặc định không đổi tên (CAT-BR-006) nhưng ẩn/hiện được (D-68).
    if (
      c.isDefault &&
      (patch.name !== undefined || patch.icon !== undefined || patch.color !== undefined)
    )
      throw new DomainError('permission_denied');
    this.assertCategoryStyle(patch.icon, patch.color);
    const name = patch.name === undefined ? undefined : this.assertName(patch.name);
    const willBeActive = patch.archived === undefined ? !c.archived : !patch.archived;
    if (willBeActive) this.assertUniqueCategoryName(name ?? c.name, c.type, c.id);
    this.repos.updateCategory(
      id,
      { name, archived: patch.archived, icon: patch.icon, color: patch.color },
      this.nowIso(),
    );
  }

  /** Sửa tên tài khoản hoặc cho phép số dư âm; không tắt "cho phép âm" khi số dư đang âm (ACC-BR). */
  editAccount(
    id: ID,
    patch: { name?: string; allowNegative?: boolean; openingMinor?: number },
  ): Account {
    const a = this.repos.listAccounts().find((x) => x.id === id);
    if (!a) throw new DomainError('account_missing');
    const name = this.assertName(patch.name ?? a.name);
    if (!a.archived) this.assertUniqueAccountName(name, id);
    // Số dư ban đầu chỉ sửa được khi chưa có giao dịch nào; sau đó dùng điều chỉnh số dư (có lý do, truy vết được).
    const openingMinor = patch.openingMinor ?? a.openingMinor;
    if (openingMinor !== a.openingMinor) {
      if (!Number.isInteger(openingMinor) || openingMinor < 0)
        throw new DomainError('amount_negative');
      if (this.accountHasTxns(id)) throw new DomainError('invalid_input', 'opening_locked');
    }
    const allowNegative = patch.allowNegative ?? a.allowNegative;
    const balance = (this.balances().get(id) ?? 0) - a.openingMinor + openingMinor;
    if (!allowNegative && balance < 0) throw new DomainError('insufficient_balance');
    const next = { ...a, name, openingMinor, allowNegative, updatedAt: this.nowIso() };
    this.repos.updateAccount(next, a.version);
    return next;
  }

  /** Gán biểu tượng/màu cho danh mục mặc định đã có từ bản cũ (chưa có kiểu); chạy lặp lại không đổi gì. */
  backfillDefaultCategoryStyles(
    items: Array<Pick<Category, 'name' | 'type'> & { icon: string; color: string }>,
  ): void {
    for (const it of items)
      this.repos.setDefaultCategoryStyle(it.name.trim(), it.type, it.icon, it.color);
  }

  /**
   * Nạp danh mục mặc định (D-10) đúng một lần: chỉ khi người dùng chưa có danh mục nào (kể cả đã lưu trữ).
   * @param items tên đã dịch theo ngôn ngữ hiện tại, lấy từ cấu hình + i18n ở tầng giao diện
   * @returns số danh mục đã tạo
   */
  seedDefaultCategories(
    items: Array<Pick<Category, 'name' | 'type'> & { icon?: string; color?: string }>,
  ): number {
    return this.repos.atomic(() => {
      if (this.repos.listCategories().length > 0) return 0;
      const now = this.nowIso();
      let n = 0;
      for (const it of items) {
        const name = it.name.trim();
        if (!name) continue;
        this.repos.insertCategory({
          id: this.newId(),
          userId: this.repos.userId,
          name,
          type: it.type,
          isDefault: true,
          archived: false,
          ...(it.icon ? { icon: it.icon } : {}),
          ...(it.color ? { color: it.color } : {}),
          version: 1,
          createdAt: now,
          updatedAt: now,
        });
        n++;
      }
      return n;
    });
  }

  /** Biểu tượng và màu phải nằm trong danh sách cấu hình (không nhận giá trị tùy ý). */
  private assertCategoryStyle(icon?: string, color?: string): void {
    const st = this.cfg.categoryStyle;
    if (icon !== undefined && !st.icons.includes(icon))
      throw new DomainError('invalid_input', 'category_icon');
    if (color !== undefined && !st.colors.includes(color))
      throw new DomainError('invalid_input', 'category_color');
  }

  createCategory(input: Pick<Category, 'name' | 'type' | 'icon' | 'color'>): Category {
    this.assertName(input.name);
    this.assertCategoryStyle(input.icon, input.color);
    this.assertUniqueCategoryName(input.name, input.type);
    const now = this.nowIso();
    const c: Category = {
      id: this.newId(),
      userId: this.repos.userId,
      name: input.name.trim(),
      type: input.type,
      isDefault: false,
      archived: false,
      ...(input.icon ? { icon: input.icon } : {}),
      ...(input.color ? { color: input.color } : {}),
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.repos.insertCategory(c);
    return c;
  }

  /**
   * Ghi giao dịch. Có `idempotencyKey` thì thử lại không tạo bản thứ hai, kể cả khi mất phản hồi (TXN-EC-016/017).
   * @param fee phí chuyển tiền (chỉ với Transfer) được ghi thành Expense riêng cùng một giao dịch DB (TXN-BR-014)
   */
  createTxn(
    input: NewTxn,
    fee?: { amountMinor: number; categoryId: ID; description?: string },
  ): Txn {
    return this.repos.atomic(() => {
      if (input.idempotencyKey) {
        const dup = this.repos.findTxnByKey(input.idempotencyKey);
        if (dup) return dup;
      }
      const now = this.nowIso();
      const t = {
        ...input,
        id: this.newId(),
        userId: this.repos.userId,
        version: 1,
        createdAt: now,
        updatedAt: now,
        createdBy: input.createdBy ?? this.repos.userId,
      } as Txn;
      validateNewTxn(t, this.ctx());
      this.repos.insertTxn(t);
      if (fee && t.type === 'transfer') {
        const f = buildTransferFee(
          t,
          fee.amountMinor,
          fee.categoryId,
          this.newId(),
          fee.description,
        );
        if (f) {
          // Kiểm tra phí sau khi Transfer đã ghi để số dư tính đúng.
          validateNewTxn(f, this.ctx());
          this.repos.insertTxn(f);
        }
      }
      return t;
    });
  }

  /** Sửa giao dịch (khóa lạc quan, kiểm tra lại luật, ghi nhật ký). Sửa Transfer cập nhật cả hai phía trong một giao dịch DB. */
  editTxn(id: ID, patch: Record<string, unknown>, expectedVersion: number): Txn {
    return this.repos.atomic(() => {
      const cur = this.repos.getTxn(id);
      if (!cur || cur.deletedAt) throw new DomainError('invalid_input', 'txn');
      // Khoản trả nợ gắn với dư nợ của khoản nợ: chỉ xóa/khôi phục (có đồng bộ), không sửa số tiền hay tài khoản.
      if (cur.type === 'debt_repayment' && ('amountMinor' in patch || 'accountId' in patch))
        throw new DomainError('invalid_input', 'debt_repayment_not_editable');
      const next = applyEdit(cur, patch as never, expectedVersion, this.nowIso()) as Txn;
      next.updatedBy = this.repos.userId;
      // Bỏ qua kiểm tra ngày tương lai khi chỉ sửa chữ mô tả để không chặn giao dịch lịch sử.
      validateNewTxn(next, this.ctx(id, cur));
      this.repos.updateTxn(next, expectedVersion);
      // Phí chuyển tiền đi cùng ngày với giao dịch chuyển.
      if (next.type === 'transfer' && next.date !== cur.date) {
        for (const fee of this.feesOf(id)) {
          this.repos.updateTxn(
            { ...fee, date: next.date, version: fee.version + 1, updatedAt: this.nowIso() } as Txn,
            fee.version,
          );
        }
      }
      return next;
    });
  }

  /** Các khoản chi phụ (phí chuyển tiền, tiền lãi trả nợ) chưa xóa đi kèm một giao dịch chính. */
  feesOf(transferId: ID): Txn[] {
    return this.repos.listTxns().filter((x) => x.feeOfId === transferId);
  }

  /**
   * Xem trước sửa: tài khoản không cho âm sẽ xuống dưới 0 sau khi áp bản vá (kể cả khi giảm khoản thu).
   * Không chặn — giao diện hỏi lại người dùng. Số dư tính hiện tại, như `negativeAfterDelete`.
   * @returns id các tài khoản bị ảnh hưởng (rỗng nếu an toàn)
   */
  negativeAfterEdit(id: ID, patch: Record<string, unknown>): ID[] {
    const cur = this.repos.getTxn(id);
    if (!cur || cur.deletedAt) return [];
    const accounts = this.repos.listAccounts();
    const txns = this.repos.listTxns();
    const before = allBalances(accounts, txns);
    const after = allBalances(
      accounts,
      txns.map((t) => (t.id === id ? ({ ...t, ...patch } as Txn) : t)),
    );
    return accounts
      .filter((a) => !a.allowNegative)
      .filter((a) => (after.get(a.id) ?? 0) < 0 && (after.get(a.id) ?? 0) < (before.get(a.id) ?? 0))
      .map((a) => a.id);
  }

  /**
   * Xem trước xóa (D-09): tài khoản không cho âm sẽ xuống dưới 0 nếu xóa giao dịch này.
   * Không chặn — giao diện cảnh báo, người dùng đồng ý thì gọi `deleteTxn`.
   * @returns id các tài khoản bị ảnh hưởng (rỗng nếu an toàn)
   */
  negativeAfterDelete(id: ID): ID[] {
    const accounts = this.repos.listAccounts();
    const txns = this.repos.listTxns();
    const before = allBalances(accounts, txns);
    const after = allBalances(
      accounts,
      txns.filter((t) => t.id !== id && !(t.type === 'refund' && t.refundOfId === id)),
    );
    return accounts
      .filter((a) => !a.allowNegative)
      .filter((a) => (after.get(a.id) ?? 0) < 0 && (after.get(a.id) ?? 0) < (before.get(a.id) ?? 0))
      .map((a) => a.id);
  }

  /** Xóa mềm: hoàn nguyên ảnh hưởng lên số dư và báo cáo; nhật ký vẫn lưu (TXN-EC-020). */
  deleteTxn(id: ID, expectedVersion: number): void {
    this.repos.atomic(() => {
      const cur = this.repos.getTxn(id);
      if (!cur || cur.deletedAt) throw new DomainError('invalid_input', 'txn');
      const now = this.nowIso();
      this.repos.updateTxn(softDelete(cur, now), expectedVersion);
      // Xóa khoản chi thì các khoản hoàn tiền liên kết đi theo (không để lại khoản hoàn mồ côi làm lệch báo cáo).
      if (cur.type === 'expense')
        for (const rf of this.repos
          .listTxns()
          .filter((x) => x.type === 'refund' && x.refundOfId === id))
          this.repos.updateTxn(softDelete(rf, now), rf.version);
      // Xóa giao dịch chuyển thì xóa luôn phí đi kèm (không để lại khoản chi mồ côi).
      if (cur.type === 'transfer' || cur.type === 'debt_repayment')
        for (const fee of this.feesOf(id))
          this.repos.updateTxn(softDelete(fee, this.nowIso()), fee.version);
      if (cur.type === 'debt_repayment') this.syncDebtAfterRepaymentChange(cur, 'deleted');
    });
  }

  /**
   * Giữ dư nợ khớp với giao dịch trả nợ (LIA-BR-010): xóa mềm → cộng lại phần gốc (ghi lịch sử loại `reversal`,
   * mở lại nếu đã tất toán); khôi phục → trừ lại (không được vượt dư nợ hiện tại). Lý do lưu dạng mã để UI dịch.
   */
  private syncDebtAfterRepaymentChange(
    t: Extract<Txn, { type: 'debt_repayment' }>,
    change: 'deleted' | 'restored',
  ): void {
    const l = this.repos.getLiability(t.liabilityId);
    if (!l) return;
    const out =
      change === 'deleted'
        ? l.outstandingMinor + t.amountMinor
        : l.outstandingMinor - t.amountMinor;
    if (out < 0) throw new DomainError('repayment_exceeds_debt');
    if (out > this.cfg.maxAmountMinor) throw new DomainError('amount_too_large');
    const now = this.nowIso();
    this.repos.updateLiability(
      {
        ...l,
        outstandingMinor: out,
        status: out === 0 ? 'settled' : 'active',
        version: l.version + 1,
        updatedAt: now,
      },
      l.version,
    );
    this.repos.insertLiabilityChange(
      {
        liabilityId: l.id,
        asOf: this.today(),
        outstandingMinor: out,
        kind: change === 'deleted' ? 'reversal' : 'repayment',
        reason: change === 'deleted' ? 'txn_deleted' : 'txn_restored',
      },
      this.newId(),
      now,
    );
  }

  /** Khôi phục giao dịch đã xóa mềm sau khi kiểm tra lại luật (tài khoản còn dùng được, số dư…). */
  restoreTxn(id: ID): Txn {
    return this.repos.atomic(() => {
      const cur = this.repos.getTxn(id);
      if (!cur || !cur.deletedAt) throw new DomainError('invalid_input', 'txn');
      const restored = {
        ...cur,
        deletedAt: null,
        version: cur.version + 1,
        updatedAt: this.nowIso(),
      } as Txn;
      validateNewTxn(restored, this.ctx(id, cur));
      this.repos.updateTxn(restored, cur.version);
      // Khôi phục khoản chi: chỉ khôi phục các khoản hoàn tiền bị xóa CÙNG lúc (không đụng khoản hoàn người dùng đã tự xóa trước đó).
      if (restored.type === 'expense')
        for (const rf of this.repos
          .listTxns({}, true)
          .filter(
            (x) => x.type === 'refund' && x.refundOfId === id && x.deletedAt === cur.deletedAt,
          )) {
          const back = {
            ...rf,
            deletedAt: null,
            version: rf.version + 1,
            updatedAt: this.nowIso(),
          } as Txn;
          validateNewTxn(back, this.ctx(rf.id, rf));
          this.repos.updateTxn(back, rf.version);
        }
      if (restored.type === 'transfer' || restored.type === 'debt_repayment') {
        const deletedFees = this.repos
          .listTxns({}, true)
          .filter((x) => x.feeOfId === id && x.deletedAt);
        for (const fee of deletedFees) {
          const back = {
            ...fee,
            deletedAt: null,
            version: fee.version + 1,
            updatedAt: this.nowIso(),
          } as Txn;
          validateNewTxn(back, this.ctx(fee.id, fee));
          this.repos.updateTxn(back, fee.version);
        }
      }
      if (restored.type === 'debt_repayment')
        this.syncDebtAfterRepaymentChange(restored, 'restored');
      return restored;
    });
  }

  /** Điều chỉnh số dư về giá trị mong muốn bằng bản ghi Adjustment có lý do (ACC-BR-011/012). */
  adjustBalance(accountId: ID, targetBalanceMinor: number, reason: string): Txn | null {
    const bal = this.balances().get(accountId);
    if (bal === undefined) throw new DomainError('account_missing');
    const delta = targetBalanceMinor - bal;
    if (delta === 0) return null;
    return this.createTxn({
      type: 'adjustment',
      accountId,
      deltaMinor: delta,
      reason,
      date: this.today(),
    });
  }

  /** Số dư hiện tại của mọi tài khoản, tái tính từ lịch sử. */
  balances(): Map<ID, number> {
    return allBalances(this.repos.listAccounts(), this.repos.listTxns());
  }

  /**
   * Trả nợ: phần gốc giảm tiền và giảm dư nợ (không là chi phí); tiền lãi ghi thành Expense riêng.
   * Tất cả trong một giao dịch DB; về 0 dư nợ thì Settled.
   */
  repayDebt(
    liabilityId: ID,
    accountId: ID,
    principalMinor: number,
    interest?: { amountMinor: number; categoryId: ID },
    link?: { recurringRuleId: ID; idempotencyKey: string },
  ): Liability {
    return this.repos.atomic(() => {
      const l = this.repos.getLiability(liabilityId);
      if (!l) throw new DomainError('invalid_input', 'liability');
      const acc = this.repos.listAccounts().find((a) => a.id === accountId);
      if (!acc) throw new DomainError('account_missing');
      if (acc.currency !== l.currency) throw new DomainError('currency_mismatch');
      const next = applyPrincipalPayment(l, principalMinor, this.nowIso());
      const repayment = this.createTxn({
        type: 'debt_repayment',
        accountId,
        liabilityId,
        amountMinor: principalMinor,
        date: this.today(),
        ...(link
          ? { recurringRuleId: link.recurringRuleId, idempotencyKey: link.idempotencyKey }
          : {}),
      });
      // Tiền lãi gắn với khoản trả: xóa/khôi phục khoản trả thì lãi đi cùng, không để lại khoản chi mồ côi.
      if (interest && interest.amountMinor > 0)
        this.createTxn({
          type: 'expense',
          accountId,
          categoryId: interest.categoryId,
          amountMinor: interest.amountMinor,
          date: this.today(),
          description: l.name,
          feeOfId: repayment.id,
        });
      this.repos.updateLiability(next, l.version);
      this.repos.insertLiabilityChange(
        {
          liabilityId,
          asOf: this.today(),
          outstandingMinor: next.outstandingMinor,
          kind: 'repayment',
        },
        this.newId(),
        this.nowIso(),
      );
      return next;
    });
  }
}

export class RecurringService {
  constructor(
    private readonly repos: Repos,
    private readonly ledger: LedgerService,
    private readonly cfg: AppConfig,
    private readonly clock: Clock,
    private readonly newId: () => ID,
  ) {}

  /**
   * Xử lý mọi quy tắc đến hạn tới hôm nay: lưu các lần phát sinh, tự ghi giao dịch (chế độ auto) và cập nhật mốc xử lý.
   * Mỗi quy tắc xử lý trong một giao dịch DB; chạy lại không tạo trùng nhờ mốc xử lý và khóa chống trùng.
   */
  run(): { occurrences: Occurrence[]; recorded: Txn[] } {
    const today = this.clock.today?.() ?? this.clock.now().toISOString().slice(0, 10);
    const nowIso = this.clock.now().toISOString();
    const all: Occurrence[] = [];
    const recorded: Txn[] = [];
    for (const rule of this.repos.listRules()) {
      // Không có gì đến hạn thì khỏi tính số dư toàn bộ giao dịch (run() chạy mỗi lần nạp dữ liệu).
      const finished = rule.endDate !== undefined && rule.endDate <= today;
      if (
        rule.status !== 'active' ||
        (!finished && dueDates(rule, rule.processedThrough, today).length === 0)
      )
        continue;
      this.repos.atomic(() => {
        const accounts = this.repos.listAccounts();
        const txns = this.repos.listTxns();
        const ctx: LedgerCtx = {
          accounts: new Map(accounts.map((a) => [a.id, a])),
          categories: new Map(this.repos.listCategories().map((c) => [c.id, c])),
          cfg: this.cfg,
          today,
          balances: allBalances(accounts, txns),
          existing: txns,
        };
        const r = processDue(rule, today, ctx, this.newId, nowIso);
        for (const t of r.txns) {
          this.repos.insertTxn({ ...t, userId: this.repos.userId });
          recorded.push(t);
        }
        for (const o of r.occurrences) this.repos.saveOccurrence(o);
        this.repos.saveRule(r.rule, nowIso);
        all.push(...r.occurrences);
      });
    }
    return { occurrences: all, recorded };
  }

  /** Xác nhận một lần chờ, có thể đổi số tiền riêng lần đó (REC-BR-010). */
  confirm(ruleId: ID, dueDate: string, overrideAmountMinor?: number): Txn {
    return this.repos.atomic(() => {
      const rule = this.repos.listRules().find((r) => r.id === ruleId);
      const occ = this.repos
        .listOccurrences()
        .find((o) => o.ruleId === ruleId && o.dueDate === dueDate);
      if (!rule || !occ) throw new DomainError('invalid_input', 'occurrence');
      if (rule.kind === 'debt') return this.confirmDebt(rule, occ, overrideAmountMinor);
      const accounts = this.repos.listAccounts();
      const txns = this.repos.listTxns();
      const ctx: LedgerCtx = {
        accounts: new Map(accounts.map((a) => [a.id, a])),
        categories: new Map(this.repos.listCategories().map((c) => [c.id, c])),
        cfg: this.cfg,
        today: this.clock.today?.() ?? this.clock.now().toISOString().slice(0, 10),
        balances: allBalances(accounts, txns),
        existing: txns,
      };
      const r = confirmOccurrence(
        rule,
        occ,
        ctx,
        this.newId(),
        this.clock.now().toISOString(),
        overrideAmountMinor,
      );
      this.repos.insertTxn({ ...r.txn, userId: this.repos.userId });
      this.repos.saveOccurrence(r.occurrence);
      return r.txn;
    });
  }

  /**
   * Xác nhận một lần trả nợ định kỳ: tách số tiền thành gốc và lãi theo dư nợ và lãi suất hiện tại, ghi khoản trả nợ
   * (giảm dư nợ) cùng khoản chi lãi qua đường trả nợ chung; giao dịch ghi theo ngày xác nhận để lịch sử dư nợ không bị lùi ngày.
   * @returns giao dịch trả nợ (phần gốc)
   */
  private confirmDebt(rule: RecurringRule, occ: Occurrence, overrideAmountMinor?: number): Txn {
    if (occ.status !== 'pending') throw new DomainError('invalid_input', 'not pending');
    const l = this.repos.getLiability(rule.liabilityId ?? '');
    if (!l) throw new DomainError('invalid_input', 'liability');
    if (l.status === 'settled' || l.outstandingMinor <= 0)
      throw new DomainError('invalid_input', 'settled');
    const total = overrideAmountMinor ?? occ.snapshot.amountMinor;
    if (!Number.isInteger(total) || total <= 0) throw new DomainError('amount_zero');
    const { principalMinor, interestMinor } = splitDebtPayment(
      l.outstandingMinor,
      l.annualRatePct,
      total,
    );
    const key = `rec:${rule.id}:${occ.dueDate}`;
    this.ledger.repayDebt(
      l.id,
      rule.accountId,
      principalMinor,
      interestMinor > 0 ? { amountMinor: interestMinor, categoryId: rule.categoryId } : undefined,
      { recurringRuleId: rule.id, idempotencyKey: key },
    );
    const txn = this.repos.findTxnByKey(key);
    if (!txn) throw new DomainError('invalid_input', 'txn');
    this.repos.saveOccurrence({ ...occ, status: 'recorded', txnId: txn.id, failure: undefined });
    return txn;
  }

  /** Bỏ qua tất cả các lần đang chờ của một quy tắc (dọn khi bị lỡ nhiều lần). @returns số lần đã bỏ qua */
  skipAllPending(ruleId: ID): number {
    return this.repos.atomic(() => {
      const pending = this.repos
        .listOccurrences()
        .filter((o) => o.ruleId === ruleId && o.status === 'pending');
      for (const o of pending) this.repos.saveOccurrence(skipOccurrence(o));
      return pending.length;
    });
  }

  /** Bỏ qua một lần chờ. */
  skip(ruleId: ID, dueDate: string): void {
    const occ = this.repos
      .listOccurrences()
      .find((o) => o.ruleId === ruleId && o.dueDate === dueDate);
    if (!occ) throw new DomainError('invalid_input', 'occurrence');
    this.repos.saveOccurrence(skipOccurrence(occ));
  }

  /**
   * Tạo quy tắc định kỳ: kiểm tra tài khoản/danh mục hợp lệ cho loại giao dịch và giới hạn số quy tắc theo gói (REC-BR-009).
   * Quy tắc đã kết thúc không tính vào giới hạn.
   */
  createRule(input: {
    name: string;
    kind: RuleKind;
    amountMinor: number;
    categoryId: ID;
    liabilityId?: ID;
    accountId: ID;
    frequency: Frequency;
    interval: number;
    startDate: string;
    endDate?: string;
    mode: 'ask' | 'auto';
  }): RecurringRule {
    return this.repos.atomic(() => {
      const rule: RecurringRule = {
        ...input,
        name: input.name.trim(),
        id: this.newId(),
        userId: this.repos.userId,
        status: 'active',
        processedThrough: null,
      };
      validateRule(rule);
      if (rule.amountMinor > this.cfg.maxAmountMinor) throw new DomainError('amount_too_large');
      this.checkRefs(rule);
      assertCanCreateRule(this.activeRuleCount(), currentPlan(this.cfg), this.cfg);
      this.repos.saveRule(rule, this.clock.now().toISOString());
      return rule;
    });
  }

  private checkRefs(
    r: Pick<RecurringRule, 'kind' | 'accountId' | 'categoryId' | 'liabilityId'>,
  ): void {
    const acc = this.repos.listAccounts().find((a) => a.id === r.accountId);
    if (!acc) throw new DomainError('account_missing');
    if (acc.archived) throw new DomainError('account_archived');
    const cat = this.repos.listCategories().find((c) => c.id === r.categoryId);
    if (!cat || cat.archived) throw new DomainError('category_missing');
    // Trả nợ: danh mục là của tiền lãi (khoản chi).
    if (cat.type !== (r.kind === 'debt' ? 'expense' : r.kind))
      throw new DomainError('category_mismatch');
    if (r.kind === 'debt') {
      const l = this.repos.getLiability(r.liabilityId ?? '');
      if (!l) throw new DomainError('invalid_input', 'liability');
      if (l.status === 'settled') throw new DomainError('invalid_input', 'settled');
      if (acc.currency !== l.currency) throw new DomainError('currency_mismatch');
    }
  }

  /** Sửa quy tắc: chỉ áp dụng cho các lần sau, lần đã sinh giữ snapshot (REC-BR-005). */
  updateRule(
    id: ID,
    patch: Partial<Omit<RecurringRule, 'id' | 'userId' | 'status' | 'processedThrough'>>,
  ): RecurringRule {
    return this.repos.atomic(() => {
      const cur = this.repos.listRules().find((r) => r.id === id);
      if (!cur) throw new DomainError('invalid_input', 'rule');
      const next = editRule(cur, patch);
      if (next.amountMinor > this.cfg.maxAmountMinor) throw new DomainError('amount_too_large');
      this.checkRefs(next);
      this.repos.saveRule(next, this.clock.now().toISOString());
      return next;
    });
  }

  /** Số quy tắc đang hoạt động — đúng thứ tự hạn mức gói (REC-BR-009); tạm dừng/kết thúc không chiếm chỗ. */
  private activeRuleCount(): number {
    return this.repos.listRules().filter((r) => r.status === 'active').length;
  }

  /** Tạm dừng / tiếp tục (không bù các lần đã lỡ, D-06) / kết thúc quy tắc. */
  setRuleStatus(id: ID, action: 'pause' | 'resume' | 'end'): RecurringRule {
    return this.repos.atomic(() => {
      const cur = this.repos.listRules().find((r) => r.id === id);
      if (!cur) throw new DomainError('invalid_input', 'rule');
      const today = this.clock.today?.() ?? this.clock.now().toISOString().slice(0, 10);
      // Tiếp tục một quy tắc cũng là làm tăng số quy tắc đang chạy: không được lách hạn mức bằng cách tạm dừng rồi tạo thêm.
      if (action === 'resume' && cur.status === 'paused')
        assertCanCreateRule(this.activeRuleCount(), currentPlan(this.cfg), this.cfg);
      const next =
        action === 'pause'
          ? pauseRule(cur)
          : action === 'resume'
            ? resumeRule(cur, today)
            : endRule(cur);
      this.repos.saveRule(next, this.clock.now().toISOString());
      return next;
    });
  }

  /** Lưu quy tắc (đường cũ, không kiểm tra giới hạn; ưu tiên dùng `createRule`). */
  saveRule(rule: RecurringRule): void {
    this.repos.saveRule(rule, this.clock.now().toISOString());
  }
}
