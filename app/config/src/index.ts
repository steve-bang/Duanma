/**
 * Mục đích: cấu hình động của ứng dụng (giới hạn, ngưỡng, tiền tệ, quyền theo vai trò, gói).
 * Quy tắc liên quan: GBR-003, GEC-003, BUD-BR-016, REC-BR-009, CUR-BR-001/007, FAM-BR-002/003/011, FCS-BR-004.
 * Phụ thuộc: không. Mọi giá trị là mặc định hợp lý; môi trường/remote config ghi đè qua `resolveConfig`.
 */

export type PlanId = 'free' | 'premium';
export type FamilyRole = 'owner' | 'member' | 'viewer';
export type FamilyAction =
  | 'view_shared_account'
  | 'create_txn'
  | 'edit_own_txn'
  | 'edit_any_txn'
  | 'manage_shared_budget'
  | 'contribute_shared_goal'
  | 'invite_member'
  | 'remove_member'
  | 'stop_sharing_account';

export interface CurrencyDef {
  code: string;
  /** Số chữ số thập phân (VND = 0, USD = 2). */
  exponent: number;
  symbol: string;
}

export interface PlanLimits {
  /** Số quy tắc định kỳ tối đa (REC-BR-009). */
  maxRecurringRules: number;
  /** Số thành viên nhóm gia đình tối đa (FAM-BR-011). */
  maxFamilyMembers: number;
}

export interface AppConfig {
  /** Tiền tệ gốc mặc định (GBR-003). */
  baseCurrency: string;
  /** Danh sách tiền tệ hỗ trợ (CUR-BR-001). */
  currencies: CurrencyDef[];
  /** Số tiền tối đa (đơn vị nhỏ nhất) cho một giao dịch/số dư (GEC-003). */
  maxAmountMinor: number;
  /** Ngưỡng cảnh báo ngân sách, theo tỷ lệ 0..1 (BUD-BR-016). */
  budgetWarnThresholds: number[];
  /** Tỷ giá cũ hơn số ngày này bị coi là lỗi thời (CUR-BR-007). */
  fxStaleAfterDays: number;
  /** Cần ít nhất số ngày dữ liệu này mới dự báo từ chi tiêu trung bình (FCS-BR-004). */
  forecastMinHistoryDays: number;
  /** Số tháng gần nhất dùng ước tính tốc độ đóng góp mục tiêu (GOAL-BR-016). */
  goalRateMonths: number;
  /** Số ngày hiệu lực của lời mời gia đình (FAM-BR-002). */
  inviteTtlDays: number;
  /** Độ dài tối thiểu mật khẩu (theo màn đăng ký: tối thiểu 8 ký tự, gồm chữ và số). */
  passwordMinLength: number;
  /** Số vòng băm mật khẩu (PBKDF2). */
  passwordHashIterations: number;
  plans: Record<PlanId, PlanLimits>;
  /** Bảng quyền theo vai trò (FAM-BR-003). */
  rolePermissions: Record<FamilyRole, FamilyAction[]>;
  /** Tên cờ tính năng bật/tắt. */
  featureFlags: Record<string, boolean>;
}

export const defaultConfig: AppConfig = {
  baseCurrency: 'VND',
  currencies: [
    { code: 'VND', exponent: 0, symbol: '₫' },
    { code: 'USD', exponent: 2, symbol: '$' },
    { code: 'EUR', exponent: 2, symbol: '€' },
  ],
  maxAmountMinor: 999_999_999_999_999,
  budgetWarnThresholds: [0.8, 1],
  fxStaleAfterDays: 7,
  forecastMinHistoryDays: 30,
  goalRateMonths: 3,
  inviteTtlDays: 7,
  passwordMinLength: 8,
  passwordHashIterations: 210_000,
  plans: {
    free: { maxRecurringRules: 5, maxFamilyMembers: 3 },
    premium: { maxRecurringRules: 50, maxFamilyMembers: 6 },
  },
  rolePermissions: {
    owner: [
      'view_shared_account',
      'create_txn',
      'edit_own_txn',
      'edit_any_txn',
      'manage_shared_budget',
      'contribute_shared_goal',
      'invite_member',
      'remove_member',
      'stop_sharing_account',
    ],
    member: ['view_shared_account', 'create_txn', 'edit_own_txn', 'contribute_shared_goal'],
    viewer: ['view_shared_account'],
  },
  featureFlags: { premiumMock: true, biometricLogin: true },
};

/** Gộp cấu hình ghi đè (một phần) lên mặc định; không sửa đối tượng đầu vào. */
export function resolveConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...defaultConfig,
    ...overrides,
    plans: { ...defaultConfig.plans, ...overrides.plans },
    rolePermissions: { ...defaultConfig.rolePermissions, ...overrides.rolePermissions },
    featureFlags: { ...defaultConfig.featureFlags, ...overrides.featureFlags },
  };
}
