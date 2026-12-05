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
  /** Tên tiếng Việt hiển thị trong danh sách chọn và ô tìm. */
  name: string;
}

export interface PlanLimits {
  /** Số quy tắc định kỳ tối đa (REC-BR-009). */
  maxRecurringRules: number;
  /** Số thành viên nhóm gia đình tối đa (FAM-BR-011). */
  maxFamilyMembers: number;
  /** Số lần xuất báo cáo tối đa mỗi tháng (REP-07); null = không giới hạn. */
  maxExportsPerMonth: number | null;
}

export interface AppConfig {
  /** Tiền tệ gốc mặc định (GBR-003). */
  baseCurrency: string;
  /** Múi giờ IANA quyết định "hôm nay" và ranh giới ngày/tháng (ngân sách, báo cáo, ngày giao dịch). */
  timezone: string;
  /** Danh sách tiền tệ hỗ trợ (CUR-BR-001). */
  currencies: CurrencyDef[];
  /** Số tiền tối đa (đơn vị nhỏ nhất) cho một giao dịch/số dư (GEC-003). */
  maxAmountMinor: number;
  /** Ngưỡng cảnh báo ngân sách, theo tỷ lệ 0..1 (BUD-BR-016). */
  budgetWarnThresholds: number[];
  /** Tỷ giá cũ hơn số ngày này bị coi là lỗi thời (CUR-BR-007). */
  fxStaleAfterDays: number;
  /** Tỷ giá mới lệch quá bấy nhiêu phần trăm so với tỷ giá hiện tại thì hỏi lại trước khi lưu (bắt lỗi gõ nhầm). */
  fxSuspiciousChangePct: number;
  /** Cần ít nhất số ngày dữ liệu này mới dự báo từ chi tiêu trung bình (FCS-BR-004). */
  forecastMinHistoryDays: number;
  /** Các tầm nhìn dự báo (số ngày) cho người dùng chọn; phần tử đầu là mặc định (FCS-BR-002). */
  forecastHorizonDays: number[];
  /** Cửa sổ lịch sử (ngày) để tính chi tiêu trung bình mỗi ngày (FCS-BR-004). */
  forecastHistoryWindowDays: number;
  /** Số ngày số dư thực tế vẽ phía trước hôm nay trên biểu đồ Dự báo (FCS-01). */
  forecastChartHistoryDays: number;
  /** Số tháng hiển thị trong lịch sử Tài sản ròng (NW-BR). */
  netWorthHistoryMonths: number;
  /** Các lựa chọn số tháng ở màn Lịch sử tài sản ròng (chip "6 tháng / 12 tháng / …"). */
  netWorthHistoryRanges: number[];
  /** Số tháng tối đa khi chọn "Tất cả" ở lịch sử tài sản ròng. */
  netWorthHistoryAllMax: number;
  /** Số giao dịch hiển thị mỗi lần ở Hoạt động trước khi bấm "Tải thêm" (TXN-BR-020). */
  activityPageSize: number;
  /** Số tháng gần nhất dùng ước tính tốc độ đóng góp mục tiêu (GOAL-BR-016). */
  goalRateMonths: number;
  /** Mốc phần trăm mặc định khi tạo mục tiêu (GOAL-BR-014); chỉ là điểm đánh dấu. */
  goalMilestonesPct: number[];
  /** Loại tài sản hợp lệ (AST-BR-003, danh sách đọc từ cấu hình; nhãn hiển thị nằm ở chuỗi i18n `asset.type.<mã>`). */
  assetTypes: string[];
  /** Loại khoản nợ hợp lệ (LIA-BR-003; nhãn ở `liability.type.<mã>`). */
  liabilityTypes: string[];
  /** Số kỳ mặc định khi xem lịch trả nợ ước tính (LIA-BR-015). */
  defaultScheduleMonths: number;
  /** Số ngày hiệu lực của lời mời gia đình (FAM-BR-002). */
  inviteTtlDays: number;
  /** Số ký tự mã lời mời gia đình (FAM-03b). */
  inviteCodeLength: number;
  /** Độ dài tối thiểu mật khẩu (theo màn đăng ký: tối thiểu 8 ký tự, gồm chữ và số). */
  passwordMinLength: number;
  /** Số vòng băm mật khẩu (PBKDF2). */
  passwordHashIterations: number;
  /** Đặt lại mật khẩu (AUTH-05/04/06): hiệu lực mã (phút), số lần nhập sai tối đa, độ dài mã, giây chờ gửi lại. */
  passwordReset: {
    ttlMinutes: number;
    maxAttempts: number;
    codeLength: number;
    resendSeconds: number;
    /**
     * Kênh gửi mã: `local` = hiện mã trên máy (CHỈ phát triển), `http` = POST tới `url` (dịch vụ email/OTP), `off` = không gửi.
     * Production đổi bằng cấu hình/biến môi trường lúc build, không sửa mã nguồn.
     */
    delivery: { mode: 'local' | 'http' | 'off'; url: string | null; timeoutMs: number };
  };
  /** Đăng nhập (AUTH-BR-006): số lần sai liên tiếp tối đa trước khi tạm khóa, và số phút khóa. */
  login: { maxFailedAttempts: number; lockMinutes: number };
  /** Khóa ứng dụng: sau bao nhiêu giây ở nền thì khóa lại khi mở lại (0 = khóa ngay). Chỉ áp dụng khi người dùng bật khóa sinh trắc. */
  security: { autoLockSeconds: number };
  /** Giao diện: thời gian tối đa (ms) giữ màn chờ để đợi font Inter; quá thời gian thì dùng font hệ thống. */
  ui: { fontWaitMs: number };
  /** Giao dịch định kỳ: số lần bị lỡ tối đa (gần nhất) được tự ghi trong một lần xử lý; các lần cũ hơn chờ người dùng xác nhận. */
  recurring: {
    autoCatchUpMax: number;
    /** Gợi ý nhanh khi chưa có quy tắc nào: mã (nhãn lấy từ i18n `recurring.suggest.<mã>`) và loại thu/chi. */
    suggestions: { id: string; kind: 'expense' | 'income' }[];
    /** Số khoản sắp đến hạn hiển thị ở Tổng quan (HOME-01b). */
    homeUpcomingMax: number;
    /** Cách ghi mặc định của quy tắc mới (tạo từ form hoặc từ "Lặp lại" khi thêm giao dịch). */
    defaultMode: 'ask' | 'auto';
  };
  /** Nhập giao dịch (TXN-UI): hậu tố số tiền, danh mục phí chuyển tiền, hành vi sau khi lưu, số bước hoàn tác xóa. */
  txn: {
    /** Hậu tố nhân số khi nhập (ví dụ "50k" = 50.000); khóa viết thường, không dấu cách. */
    amountSuffixes: Record<string, number>;
    /** Mã danh mục (nhãn lấy từ i18n `category.default.<mã>`) dùng cho phí chuyển tiền khi người dùng chưa chọn. */
    transferFeeCategoryCode: string;
    /** `stay` = ở lại màn nhập kèm thông báo (ghi liên tiếp nhanh); `activity` = chuyển sang danh sách. */
    addAfterSave: 'stay' | 'activity';
    /** Số giao dịch vừa xóa có thể hoàn tác liên tiếp. */
    undoStackMax: number;
  };
  /** Số mật khẩu gần nhất không được dùng lại khi đặt/đổi mật khẩu (AUTH-BR-004). */
  passwordHistoryCount: number;
  /** Độ dài tối đa của tên tài khoản/danh mục (ký tự). */
  nameMaxLength: number;
  /**
   * Pháp lý (D-73): đường dẫn tới Điều khoản và Chính sách quyền riêng tư (null = chưa có, [CẦN ĐIỀN]: chưa hiện thành liên kết),
   * phiên bản điều khoản được lưu cùng thời điểm người dùng đồng ý khi đăng ký.
   */
  legal: { termsUrl: string | null; privacyUrl: string | null; termsVersion: string };
  /** Màn Tổng quan: số giao dịch gần đây hiển thị. */
  home: { recentCount: number };
  /** Danh sách tháng trong sheet chọn tháng của màn Ngân sách: số tháng quá khứ và tương lai so với tháng hiện tại. */
  budgetMonths: { back: number; ahead: number };
  /** Cỡ tối đa (ký tự) của tệp sao lưu khi khôi phục; lớn hơn bị từ chối để tránh treo máy. */
  restoreMaxChars: number;
  plans: Record<PlanId, PlanLimits>;
  /** Bảng quyền theo vai trò (FAM-BR-003). */
  rolePermissions: Record<FamilyRole, FamilyAction[]>;
  /** Onboarding (ONB-04): các mức ngân sách tháng gợi ý và đơn vị làm tròn xuống của ước tính chi mỗi ngày (đơn vị nhỏ nhất của tiền tệ gốc). */
  onboarding: { budgetSuggestionsMinor: number[]; dailyRoundMinor: number };
  /**
   * Mã danh mục mặc định theo loại (D-10, theo ONB-03/CAT-01); tên hiển thị lấy từ i18n `category.default.<mã>`.
   * `preselected`: mã được chọn sẵn ở ONB-03; `required`: luôn có, không hiện thành chip ("Khác").
   */
  defaultCategories: {
    expense: string[];
    income: string[];
    preselected: string[];
    required: string[];
  };
  /**
   * Kiểu hiển thị danh mục (CAT-02): khóa biểu tượng và màu nền được phép chọn, kiểu cho từng mã danh mục mặc định,
   * và biểu tượng dùng khi danh mục chưa có kiểu. Khóa biểu tượng ánh xạ sang hình ở tầng giao diện.
   */
  categoryStyle: {
    icons: string[];
    colors: string[];
    fallbackIcon: string;
    defaults: Record<string, { icon: string; color: string }>;
  };
  /** Biểu tượng và màu theo loại tài sản / loại khoản nợ (khóa = mã loại trong assetTypes / liabilityTypes); loại lạ dùng biểu tượng dự phòng. */
  wealthTypeStyle: {
    asset: Record<string, { icon: string; color: string }>;
    liability: Record<string, { icon: string; color: string }>;
  };
  /** Tên cờ tính năng bật/tắt. */
  featureFlags: Record<string, boolean>;
}

export const defaultConfig: AppConfig = {
  baseCurrency: 'VND',
  timezone: 'Asia/Ho_Chi_Minh',
  currencies: [
    { code: 'VND', exponent: 0, symbol: '₫', name: 'Đồng Việt Nam' },
    { code: 'USD', exponent: 2, symbol: '$', name: 'Đô la Mỹ' },
    { code: 'EUR', exponent: 2, symbol: '€', name: 'Euro' },
  ],
  maxAmountMinor: 999_999_999_999_999,
  budgetWarnThresholds: [0.8, 1],
  fxStaleAfterDays: 7,
  fxSuspiciousChangePct: 30,
  forecastMinHistoryDays: 30,
  forecastHorizonDays: [30, 60, 90],
  forecastHistoryWindowDays: 90,
  forecastChartHistoryDays: 30,
  netWorthHistoryMonths: 6,
  netWorthHistoryRanges: [6, 12, 24],
  netWorthHistoryAllMax: 60,
  activityPageSize: 50,
  goalRateMonths: 3,
  goalMilestonesPct: [25, 50, 75, 100],
  assetTypes: ['real_estate', 'vehicle', 'gold', 'securities', 'other'],
  liabilityTypes: ['home_loan', 'car_loan', 'consumer_loan', 'credit_card', 'other'],
  defaultScheduleMonths: 12,
  inviteTtlDays: 7,
  inviteCodeLength: 8,
  passwordMinLength: 8,
  passwordHashIterations: 210_000,
  passwordReset: {
    ttlMinutes: 10,
    maxAttempts: 5,
    codeLength: 6,
    resendSeconds: 60,
    delivery: { mode: 'local', url: null, timeoutMs: 8000 },
  },
  login: { maxFailedAttempts: 5, lockMinutes: 15 },
  security: { autoLockSeconds: 60 },
  passwordHistoryCount: 3,
  nameMaxLength: 40,
  restoreMaxChars: 20_000_000,
  legal: { termsUrl: null, privacyUrl: null, termsVersion: '1' },
  wealthTypeStyle: {
    asset: {
      real_estate: { icon: 'house', color: '#B7791F' },
      vehicle: { icon: 'car', color: '#0F8B8D' },
      gold: { icon: 'wallet', color: '#8E44AD' },
      securities: { icon: 'trending-up', color: '#5B50EA' },
      other: { icon: 'tag', color: '#5A6B82' },
    },
    liability: {
      home_loan: { icon: 'house', color: '#B7791F' },
      car_loan: { icon: 'car', color: '#0F8B8D' },
      consumer_loan: { icon: 'wallet', color: '#8E44AD' },
      credit_card: { icon: 'landmark', color: '#5B50EA' },
      other: { icon: 'tag', color: '#5A6B82' },
    },
  },
  categoryStyle: {
    icons: [
      'utensils',
      'coffee',
      'car',
      'bus',
      'house',
      'shopping-bag',
      'shopping-cart',
      'film',
      'music',
      'heart-pulse',
      'dumbbell',
      'graduation-cap',
      'receipt',
      'plane',
      'gift',
      'baby',
      'paw-print',
      'smartphone',
      'wrench',
      'briefcase',
      'award',
      'landmark',
      'trending-up',
      'piggy-bank',
      'wallet',
      'tag',
      'ellipsis',
    ],
    colors: [
      '#5B50EA',
      '#0F8B8D',
      '#B7791F',
      '#8E44AD',
      '#5A6B82',
      '#D14B64',
      '#2E8B57',
      '#2F6FDE',
    ],
    fallbackIcon: 'tag',
    defaults: {
      food: { icon: 'utensils', color: '#5B50EA' },
      transport: { icon: 'car', color: '#0F8B8D' },
      housing: { icon: 'house', color: '#B7791F' },
      shopping: { icon: 'shopping-bag', color: '#8E44AD' },
      entertainment: { icon: 'film', color: '#D14B64' },
      health: { icon: 'heart-pulse', color: '#2E8B57' },
      education: { icon: 'graduation-cap', color: '#2F6FDE' },
      bills: { icon: 'receipt', color: '#B7791F' },
      travel: { icon: 'plane', color: '#0F8B8D' },
      gift: { icon: 'gift', color: '#D14B64' },
      other_expense: { icon: 'ellipsis', color: '#5A6B82' },
      salary: { icon: 'briefcase', color: '#0F8B8D' },
      bonus: { icon: 'gift', color: '#8E44AD' },
      other_income: { icon: 'ellipsis', color: '#5A6B82' },
      bank_fee: { icon: 'landmark', color: '#5A6B82' },
    },
  },
  home: { recentCount: 5 },
  budgetMonths: { back: 12, ahead: 3 },
  ui: { fontWaitMs: 2500 },
  recurring: {
    autoCatchUpMax: 31,
    homeUpcomingMax: 3,
    defaultMode: 'ask',
    suggestions: [
      { id: 'rent', kind: 'expense' },
      { id: 'salary', kind: 'income' },
      { id: 'internet', kind: 'expense' },
      { id: 'subscription', kind: 'expense' },
    ],
  },
  txn: {
    amountSuffixes: { k: 1_000, tr: 1_000_000, tỷ: 1_000_000_000, ty: 1_000_000_000 },
    transferFeeCategoryCode: 'bank_fee',
    addAfterSave: 'stay',
    undoStackMax: 5,
  },
  plans: {
    free: { maxRecurringRules: 5, maxFamilyMembers: 3, maxExportsPerMonth: 3 },
    premium: { maxRecurringRules: 50, maxFamilyMembers: 6, maxExportsPerMonth: null },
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
  onboarding: {
    budgetSuggestionsMinor: [5_000_000, 10_000_000, 15_000_000],
    dailyRoundMinor: 1000,
  },
  defaultCategories: {
    expense: [
      'food',
      'transport',
      'housing',
      'shopping',
      'entertainment',
      'health',
      'education',
      'bills',
      'travel',
      'gift',
      'other_expense',
    ],
    income: ['salary', 'bonus', 'other_income'],
    preselected: ['food', 'transport', 'housing', 'shopping', 'health', 'bills', 'salary'],
    required: ['other_expense', 'other_income'],
  },
  featureFlags: {
    premiumMock: true,
    biometricLogin: true,
    privacyMask: true,
    reportExport: true,
  },
};

/** Gộp cấu hình ghi đè (một phần) lên mặc định; không sửa đối tượng đầu vào. */
export function resolveConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...defaultConfig,
    ...overrides,
    plans: { ...defaultConfig.plans, ...overrides.plans },
    rolePermissions: { ...defaultConfig.rolePermissions, ...overrides.rolePermissions },
    featureFlags: { ...defaultConfig.featureFlags, ...overrides.featureFlags },
    txn: { ...defaultConfig.txn, ...overrides.txn },
    recurring: { ...defaultConfig.recurring, ...overrides.recurring },
    security: { ...defaultConfig.security, ...overrides.security },
    legal: { ...defaultConfig.legal, ...overrides.legal },
    home: { ...defaultConfig.home, ...overrides.home },
    budgetMonths: { ...defaultConfig.budgetMonths, ...overrides.budgetMonths },
    categoryStyle: { ...defaultConfig.categoryStyle, ...overrides.categoryStyle },
    wealthTypeStyle: {
      asset: { ...defaultConfig.wealthTypeStyle.asset, ...overrides.wealthTypeStyle?.asset },
      liability: {
        ...defaultConfig.wealthTypeStyle.liability,
        ...overrides.wealthTypeStyle?.liability,
      },
    },
    login: { ...defaultConfig.login, ...overrides.login },
    passwordReset: {
      ...defaultConfig.passwordReset,
      ...overrides.passwordReset,
      delivery: { ...defaultConfig.passwordReset.delivery, ...overrides.passwordReset?.delivery },
    },
  };
}

/**
 * Gói đang áp dụng. Premium chưa nối thanh toán thật: cờ `premiumMock` bật thì coi như Premium (xem DEVIATIONS).
 */
export function currentPlan(cfg: AppConfig): PlanId {
  return cfg.featureFlags.premiumMock ? 'premium' : 'free';
}
