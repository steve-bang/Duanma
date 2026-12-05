/**
 * Mục đích: dịch vụ Tài sản và Khoản nợ (tạo, định giá lại, cập nhật dư nợ có lý do, lưu trữ) kèm lịch sử.
 * Quy tắc liên quan: AST-BR-003..010 (loại từ cấu hình, không tài sản kiểu tiền, giá trị = lần định giá mới nhất),
 * LIA-BR-003/009..012 (dư nợ về 0 = tất toán, lưu trữ vẫn tính Net Worth), NW-BR-011/012, xóa mềm.
 * Phụ thuộc: ./repos, ./services (Clock), @pfm/domain, @pfm/config.
 */
import type { AppConfig } from '@pfm/config';
import { DomainError, validateAsset, type Asset, type ID, type Liability } from '@pfm/domain';
import type { Repos } from './repos';
import type { Clock } from './services';

export interface AssetInput {
  name: string;
  type: string;
  valueMinor: number;
  currency: string;
  acquiredOn?: string;
}
export interface LiabilityInput {
  name: string;
  type: string;
  outstandingMinor: number;
  currency: string;
  annualRatePct?: number;
  dueDate?: string;
  earlyFeePct?: number;
}

export class WealthService {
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
  private checkCurrency(code: string): void {
    if (!this.cfg.currencies.some((c) => c.code === code))
      throw new DomainError('invalid_input', 'currency');
  }
  private checkAmount(v: number, allowZero: boolean): void {
    if (!Number.isInteger(v) || v < 0) throw new DomainError('amount_negative');
    if (!allowZero && v === 0) throw new DomainError('amount_zero');
    if (v > this.cfg.maxAmountMinor) throw new DomainError('amount_too_large');
  }
  private asset(id: ID): Asset {
    const a = this.repos.listAssets().find((x) => x.id === id);
    if (!a) throw new DomainError('invalid_input', 'asset');
    return a;
  }
  private liability(id: ID): Liability {
    const l = this.repos.getLiability(id);
    if (!l) throw new DomainError('invalid_input', 'liability');
    return l;
  }

  /** Tạo tài sản (loại phải nằm trong cấu hình và không phải loại tiền/tài khoản) kèm bản ghi định giá đầu tiên. */
  createAsset(input: AssetInput): Asset {
    if (!input.name.trim()) throw new DomainError('invalid_input', 'name');
    validateAsset(input);
    if (!this.cfg.assetTypes.includes(input.type))
      throw new DomainError('invalid_input', 'asset type');
    this.checkCurrency(input.currency);
    this.checkAmount(input.valueMinor, true);
    const now = this.nowIso();
    const a: Asset = {
      id: this.newId(),
      userId: this.repos.userId,
      name: input.name.trim(),
      type: input.type,
      valueMinor: input.valueMinor,
      currency: input.currency,
      acquiredOn: input.acquiredOn,
      owned: true,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.repos.atomic(() => {
      this.repos.insertAsset(a);
      this.repos.insertAssetValuation(
        { assetId: a.id, asOf: this.today(), valueMinor: a.valueMinor, kind: 'initial' },
        this.newId(),
        now,
      );
    });
    return a;
  }

  /**
   * Định giá lại: thêm một bản ghi lịch sử. Giá trị hiện tại là lần có ngày hiệu lực mới nhất (nhập bù quá khứ chỉ vào lịch sử).
   * @throws DomainError future_date nếu ngày hiệu lực ở tương lai; invalid_input nếu tài sản đã ngừng sở hữu
   */
  revalue(assetId: ID, valueMinor: number, asOf: string = this.today(), note?: string): Asset {
    this.checkAmount(valueMinor, true);
    if (asOf > this.today()) throw new DomainError('future_date');
    return this.repos.atomic(() => {
      const a = this.asset(assetId);
      if (!a.owned) throw new DomainError('invalid_input', 'not owned');
      const now = this.nowIso();
      const latest = this.repos
        .listAssetValuations(assetId)
        .reduce((m, v) => (v.asOf > m ? v.asOf : m), '');
      this.repos.insertAssetValuation(
        { assetId, asOf, valueMinor, note: note?.trim() || undefined, kind: 'update' },
        this.newId(),
        now,
      );
      if (asOf < latest) return a;
      const next = { ...a, valueMinor, version: a.version + 1, updatedAt: now };
      this.repos.updateAsset(next, a.version);
      return next;
    });
  }

  /**
   * Hủy một lần định giá lại (đánh dấu, lịch sử giữ nguyên); không hủy được định giá ban đầu.
   * Giá trị hiện tại được tính lại từ bản định giá còn hiệu lực mới nhất (NW-BR).
   */
  voidValuation(valuationId: ID): Asset {
    return this.repos.atomic(() => {
      const v = this.repos.listAssetValuations().find((x) => x.id === valuationId);
      if (!v || v.kind !== 'update') throw new DomainError('invalid_input', 'valuation');
      const a = this.asset(v.assetId);
      if (!a.owned) throw new DomainError('invalid_input', 'not owned');
      if (!this.repos.voidAssetValuation(valuationId, this.nowIso()))
        throw new DomainError('invalid_input', 'valuation');
      const remaining = this.repos.listAssetValuations(a.id);
      const cur = remaining[remaining.length - 1];
      if (!cur || cur.valueMinor === a.valueMinor) return a;
      const next = {
        ...a,
        valueMinor: cur.valueMinor,
        version: a.version + 1,
        updatedAt: this.nowIso(),
      };
      this.repos.updateAsset(next, a.version);
      return next;
    });
  }

  /** Đổi tên, loại, ngày sở hữu của tài sản (không đổi giá trị: dùng `revalue` để có lịch sử). */
  editAsset(assetId: ID, patch: { name?: string; type?: string; acquiredOn?: string }): Asset {
    const a = this.asset(assetId);
    const next: Asset = {
      ...a,
      ...patch,
      name: (patch.name ?? a.name).trim(),
      version: a.version + 1,
      updatedAt: this.nowIso(),
    };
    if (!next.name) throw new DomainError('invalid_input', 'name');
    validateAsset(next);
    if (!this.cfg.assetTypes.includes(next.type))
      throw new DomainError('invalid_input', 'asset type');
    this.repos.updateAsset(next, a.version);
    return next;
  }

  /** Lưu trữ (ngừng sở hữu: không tính vào Net Worth) hoặc khôi phục tài sản (NW-BR-011). */
  setAssetOwned(assetId: ID, owned: boolean): Asset {
    const a = this.asset(assetId);
    const next = { ...a, owned, version: a.version + 1, updatedAt: this.nowIso() };
    this.repos.updateAsset(next, a.version);
    return next;
  }

  /** Tạo khoản nợ với dư nợ > 0 (không tạo giao dịch thu chi) kèm bản ghi dư nợ đầu tiên. */
  createLiability(input: LiabilityInput): Liability {
    if (!input.name.trim()) throw new DomainError('invalid_input', 'name');
    if (!this.cfg.liabilityTypes.includes(input.type))
      throw new DomainError('invalid_input', 'liability type');
    this.checkCurrency(input.currency);
    this.checkAmount(input.outstandingMinor, false);
    if (
      input.annualRatePct !== undefined &&
      (!(input.annualRatePct >= 0) || input.annualRatePct > 1000)
    )
      throw new DomainError('invalid_input', 'rate');
    if (input.earlyFeePct !== undefined && (!(input.earlyFeePct >= 0) || input.earlyFeePct > 100))
      throw new DomainError('invalid_input', 'early fee');
    const now = this.nowIso();
    const l: Liability = {
      id: this.newId(),
      userId: this.repos.userId,
      name: input.name.trim(),
      type: input.type,
      outstandingMinor: input.outstandingMinor,
      currency: input.currency,
      annualRatePct: input.annualRatePct,
      dueDate: input.dueDate,
      earlyFeePct: input.earlyFeePct,
      status: 'active',
      archived: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.repos.atomic(() => {
      this.repos.insertLiability(l);
      this.repos.insertLiabilityChange(
        {
          liabilityId: l.id,
          asOf: this.today(),
          outstandingMinor: l.outstandingMinor,
          kind: 'initial',
        },
        this.newId(),
        now,
      );
    });
    return l;
  }

  /** Sửa thông tin khoản nợ (tên, loại, lãi suất, ngày đến hạn); dư nợ chỉ đổi qua `adjustOutstanding` hoặc trả nợ. */
  editLiability(
    id: ID,
    patch: {
      name?: string;
      type?: string;
      annualRatePct?: number;
      dueDate?: string;
      earlyFeePct?: number;
      payoffExtraMinor?: number;
    },
  ): Liability {
    const l = this.liability(id);
    const next: Liability = {
      ...l,
      ...patch,
      name: (patch.name ?? l.name).trim(),
      version: l.version + 1,
      updatedAt: this.nowIso(),
    };
    if (!next.name) throw new DomainError('invalid_input', 'name');
    if (!this.cfg.liabilityTypes.includes(next.type))
      throw new DomainError('invalid_input', 'liability type');
    if (
      next.annualRatePct !== undefined &&
      (!(next.annualRatePct >= 0) || next.annualRatePct > 1000)
    )
      throw new DomainError('invalid_input', 'rate');
    if (next.earlyFeePct !== undefined && (!(next.earlyFeePct >= 0) || next.earlyFeePct > 100))
      throw new DomainError('invalid_input', 'early fee');
    if (
      next.payoffExtraMinor !== undefined &&
      (!Number.isInteger(next.payoffExtraMinor) || next.payoffExtraMinor <= 0)
    )
      throw new DomainError('invalid_input', 'payoff extra');
    this.repos.updateLiabilityFull(next, l.version);
    return next;
  }

  /**
   * Hoàn tác lần cập nhật dư nợ GẦN NHẤT (chỉ loại cập nhật tay): dư nợ và trạng thái quay về bản ghi trước.
   * Không hoàn tác bản trả nợ (đã gắn với giao dịch) hay bản không phải mới nhất để tránh lệch với các lần trả sau.
   */
  undoLiabilityAdjustment(changeId: ID): Liability {
    return this.repos.atomic(() => {
      const c = this.repos.listLiabilityChanges().find((x) => x.id === changeId);
      if (!c || c.kind !== 'update') throw new DomainError('invalid_input', 'change');
      const all = this.repos.listLiabilityChanges(c.liabilityId);
      if (all[all.length - 1]?.id !== changeId)
        throw new DomainError('invalid_input', 'not latest');
      const prev = all[all.length - 2];
      if (!prev) throw new DomainError('invalid_input', 'no previous');
      const l = this.liability(c.liabilityId);
      this.repos.voidLiabilityChange(changeId, this.nowIso());
      const next: Liability = {
        ...l,
        outstandingMinor: prev.outstandingMinor,
        status: prev.outstandingMinor === 0 ? 'settled' : 'active',
        version: l.version + 1,
        updatedAt: this.nowIso(),
      };
      this.repos.updateLiabilityFull(next, l.version);
      return next;
    });
  }

  /**
   * Cập nhật dư nợ theo sao kê: bắt buộc có lý do, không tạo giao dịch thu chi; về 0 thì tất toán (LIA-BR-012).
   */
  adjustOutstanding(id: ID, newOutstandingMinor: number, reason: string): Liability {
    this.checkAmount(newOutstandingMinor, true);
    if (!reason.trim()) throw new DomainError('invalid_input', 'reason');
    return this.repos.atomic(() => {
      const l = this.liability(id);
      const now = this.nowIso();
      const next: Liability = {
        ...l,
        outstandingMinor: newOutstandingMinor,
        status: newOutstandingMinor === 0 ? 'settled' : 'active',
        version: l.version + 1,
        updatedAt: now,
      };
      this.repos.updateLiabilityFull(next, l.version);
      this.repos.insertLiabilityChange(
        {
          liabilityId: id,
          asOf: this.today(),
          outstandingMinor: newOutstandingMinor,
          kind: 'update',
          reason: reason.trim(),
        },
        this.newId(),
        now,
      );
      return next;
    });
  }

  /** Lưu trữ / bỏ lưu trữ khoản nợ; khi còn dư nợ, dư nợ vẫn tính vào Net Worth (NW-BR-012). */
  setLiabilityArchived(id: ID, archived: boolean): Liability {
    const l = this.liability(id);
    const next = { ...l, archived, version: l.version + 1, updatedAt: this.nowIso() };
    this.repos.updateLiabilityFull(next, l.version);
    return next;
  }
}
