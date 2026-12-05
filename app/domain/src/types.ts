/**
 * Mục đích: kiểu dữ liệu nghiệp vụ cốt lõi (tài khoản, giao dịch, danh mục, tỷ giá).
 * Quy tắc liên quan: GBR-001..014, ACC-BR, CAT-BR, TXN-BR, DM (xóa mềm, version, UTC).
 * Phụ thuộc: ./dates, ./money.
 */
import type { ISODate } from './dates';

export type ID = string;
export type AccountKind = 'cash' | 'bank' | 'ewallet';
export type CategoryType = 'income' | 'expense';

export interface Audit {
  version: number;
  createdAt: string;
  updatedAt: string;
  /** Xóa mềm (không xóa cứng dữ liệu người dùng). */
  deletedAt?: string | null;
}

export interface Account extends Audit {
  id: ID;
  userId: ID;
  name: string;
  kind: AccountKind;
  currency: string;
  /** Số dư ban đầu (>= 0). */
  openingMinor: number;
  /** Cho phép số dư âm (mặc định false). */
  allowNegative: boolean;
  archived: boolean;
}

export interface Category extends Audit {
  id: ID;
  userId: ID | null;
  name: string;
  type: CategoryType;
  isDefault: boolean;
  archived: boolean;
  /** Khóa biểu tượng và màu nền (trong `categoryStyle` cấu hình); trống = dùng kiểu mặc định theo giao diện. */
  icon?: string;
  color?: string;
}

interface TxnBase extends Audit {
  id: ID;
  userId: ID;
  date: ISODate;
  description?: string;
  /** Khóa chống ghi trùng khi thử lại (TXN-BR-022). */
  idempotencyKey?: string;
  recurringRuleId?: ID;
  /** Người tạo / sửa (chế độ Gia đình, FAM-BR-006). */
  createdBy?: ID;
  updatedBy?: ID;
  /** Khoản chi phụ đi kèm một giao dịch chính (phí chuyển tiền → giao dịch chuyển; tiền lãi → khoản trả nợ): xóa/khôi phục theo giao dịch chính, đổi ngày theo giao dịch chuyển. */
  feeOfId?: ID;
}

export interface ExpenseTxn extends TxnBase {
  type: 'expense';
  accountId: ID;
  categoryId: ID;
  amountMinor: number;
}
export interface IncomeTxn extends TxnBase {
  type: 'income';
  accountId: ID;
  categoryId: ID;
  amountMinor: number;
}
export interface TransferTxn extends TxnBase {
  type: 'transfer';
  fromAccountId: ID;
  toAccountId: ID;
  /** Số tiền theo tiền tệ tài khoản nguồn. */
  amountMinor: number;
  /** Số nhận thực tế khi khác tiền tệ (CUR-BR-006). */
  toAmountMinor?: number;
}
export interface RefundTxn extends TxnBase {
  type: 'refund';
  accountId: ID;
  amountMinor: number;
  refundOfId?: ID;
  /** Bắt buộc khi không liên kết giao dịch gốc (TXN-BR-025). */
  categoryId?: ID;
}
export interface AdjustmentTxn extends TxnBase {
  type: 'adjustment';
  accountId: ID;
  /** Thay đổi có dấu, khác 0 (ACC-BR-011). */
  deltaMinor: number;
  reason: string;
}
export interface DebtRepaymentTxn extends TxnBase {
  type: 'debt_repayment';
  accountId: ID;
  liabilityId: ID;
  /** Phần gốc trả: giảm tiền và giảm nợ, không phải chi phí (LIA-BR-010). */
  amountMinor: number;
}

export type Txn =
  ExpenseTxn | IncomeTxn | TransferTxn | RefundTxn | AdjustmentTxn | DebtRepaymentTxn;

export interface Asset extends Audit {
  id: ID;
  userId: ID;
  name: string;
  type: string;
  valueMinor: number;
  currency: string;
  acquiredOn?: ISODate;
  /** false = đã bán / ngừng sở hữu (NW-BR-011). */
  owned: boolean;
}

export type LiabilityStatus = 'active' | 'settled';
export interface Liability extends Audit {
  id: ID;
  userId: ID;
  name: string;
  type: string;
  outstandingMinor: number;
  currency: string;
  /** Lãi suất năm, phần trăm (ví dụ 12 = 12%/năm). */
  annualRatePct?: number;
  dueDate?: ISODate;
  /** Phí tất toán sớm, % trên số trả trước (người dùng tự nhập; không có thì chưa tính phí). */
  earlyFeePct?: number;
  /** Kế hoạch trả thêm mỗi tháng đã chọn ở màn Phương án tất toán (đơn vị nhỏ nhất của tiền tệ khoản nợ). */
  payoffExtraMinor?: number;
  status: LiabilityStatus;
  /** Lưu trữ chỉ ẩn khỏi danh sách; dư nợ còn lại vẫn tính vào Net Worth (NW-BR-012). */
  archived?: boolean;
}

/** Một lần định giá tài sản (AST-BR-005/006): giá trị hiện tại là lần mới nhất theo `asOf`. */
export interface AssetValuation {
  /** Mã bản ghi (có khi đọc từ kho dữ liệu) để hủy bản ghi. */
  id?: ID;
  assetId: ID;
  asOf: ISODate;
  valueMinor: number;
  note?: string;
  kind: 'initial' | 'update';
}

/** Một lần thay đổi dư nợ: cập nhật tay có lý do, hoặc trả gốc. */
export interface LiabilityChange {
  /** Mã bản ghi (có khi đọc từ kho dữ liệu) để hoàn tác. */
  id?: ID;
  liabilityId: ID;
  asOf: ISODate;
  outstandingMinor: number;
  /** `reversal`: hoàn lại dư nợ do xóa giao dịch trả nợ (không hoàn tác riêng được). */
  kind: 'initial' | 'update' | 'repayment' | 'reversal';
  reason?: string;
}
