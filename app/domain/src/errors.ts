/**
 * Mục đích: mã lỗi nghiệp vụ dùng chung; UI ánh xạ mã sang chuỗi i18n (`error.<code>`).
 * Quy tắc liên quan: TXN-BR-002, TXN-EC-001..020, GEC-001..003.
 * Phụ thuộc: không.
 */
export type ErrorCode =
  | 'amount_zero'
  | 'amount_negative'
  | 'amount_too_large'
  | 'amount_not_integer'
  | 'account_archived'
  | 'account_missing'
  | 'category_mismatch'
  | 'category_archived'
  | 'name_too_long'
  | 'category_missing'
  | 'transfer_same_account'
  | 'currency_mismatch'
  | 'insufficient_balance'
  | 'future_date'
  | 'refund_exceeds'
  | 'refund_needs_category'
  | 'version_conflict'
  | 'permission_denied'
  | 'invalid_input'
  | 'rate_missing'
  | 'limit_reached'
  | 'duplicate_budget'
  | 'duplicate_name'
  | 'repayment_exceeds_debt'
  | 'target_date_past'
  | 'goal_paused'
  | 'goal_archived'
  | 'catch_up_limit';

/** Lỗi nghiệp vụ có mã ổn định để UI dịch. */
export class DomainError extends Error {
  constructor(
    public readonly code: ErrorCode,
    detail?: string,
  ) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'DomainError';
  }
}
