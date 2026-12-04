/**
 * Mục đích: logic thuần của Onboarding (ONB-01..06): xác định bước hiện tại, tiến độ, bước tùy chọn.
 * Quy tắc liên quan: canvas 02 — 3 bước bắt buộc (giới thiệu, tài khoản đầu, danh mục); ngân sách và giao dịch đầu tùy chọn; ONB-BR-006 (danh mục chọn sẵn), ONB-BR-007.
 * Phụ thuộc: không.
 */
export const ONBOARDING_STEPS = ['intro', 'account', 'categories', 'budget', 'transaction', 'done'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];
/** Trạng thái lưu: chỉ số bước (đang làm dở) hoặc 'done'. */
export type OnboardingState = number | 'done';

const LAST = ONBOARDING_STEPS.length - 1;

/**
 * Suy ra trạng thái từ giá trị đã lưu và dữ liệu thực có.
 * Người dùng đã có tài khoản (dữ liệu cũ) coi như xong; đang ở bước sau tài khoản mà chưa có tài khoản thì quay về bước tạo tài khoản.
 */
export function resolveOnboarding(stored: string | null, hasAccounts: boolean): OnboardingState {
  if (stored === 'done') return 'done';
  const n = stored === null ? NaN : Number(stored);
  if (!Number.isInteger(n) || n < 0 || n > LAST) return hasAccounts ? 'done' : 0;
  if (n > 1 && !hasAccounts) return 1;
  return n;
}

/** Bước kế tiếp / trước đó (không vượt biên). */
export const nextStep = (i: number) => Math.min(i + 1, LAST);
export const prevStep = (i: number) => Math.max(i - 1, 0);

/** Bước tùy chọn (có nút "Để sau"): ngân sách đầu và giao dịch đầu. */
export const isOptionalStep = (i: number) => ONBOARDING_STEPS[i] === 'budget' || ONBOARDING_STEPS[i] === 'transaction';

/** Tiến độ 0–100 theo bước hiện tại. */
export const progressPct = (i: number) => Math.round((i / LAST) * 100);

/** Số ngày của tháng "YYYY-MM". */
export function daysInMonth(ym: string): number {
  const [y, m] = ym.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, m ?? 1, 0)).getUTCDate();
}

/**
 * Ước tính chi mỗi ngày (ONB-04): ngân sách tháng chia số ngày, làm tròn xuống theo đơn vị cấu hình.
 * Nếu làm tròn ra 0 (ngân sách quá nhỏ) thì giữ phần nguyên chưa làm tròn.
 */
export function dailyEstimate(monthlyMinor: number, ym: string, roundMinor: number): number {
  if (!Number.isFinite(monthlyMinor) || monthlyMinor <= 0) return 0;
  const raw = Math.floor(monthlyMinor / daysInMonth(ym));
  const step = Math.max(1, Math.floor(roundMinor));
  const rounded = Math.floor(raw / step) * step;
  return rounded > 0 ? rounded : raw;
}

/** Danh mục có thể chọn ở ONB-03 và những mã nào được chọn sẵn (ONB-BR-006). */
export interface CategoryPick {
  id: string;
  name: string;
  type: 'expense' | 'income';
  archived: boolean;
  isDefault: boolean;
}
export interface OnboardingCategoryDefaults {
  expense: string[];
  income: string[];
  preselected: string[];
  required: string[];
}
export function categoryChips(
  cats: CategoryPick[],
  d: OnboardingCategoryDefaults,
  labelOf: (code: string) => string,
): { chips: CategoryPick[]; initialSkipIds: string[] } {
  const key = (type: string, name: string) => `${type}:${name}`;
  const typeOf = (code: string) => (d.income.includes(code) ? 'income' : 'expense');
  const required = new Set(d.required.map((c) => key(typeOf(c), labelOf(c))));
  const pre = new Set(d.preselected.map((c) => key(typeOf(c), labelOf(c))));
  const active = cats.filter((c) => !c.archived);
  const chips = active.filter((c) => !(c.isDefault && required.has(key(c.type, c.name))));
  const initialSkipIds = chips.filter((c) => c.isDefault && !pre.has(key(c.type, c.name))).map((c) => c.id);
  return { chips, initialSkipIds };
}

/** Thanh tiến độ 4 đoạn cho ONB-02..05; trang giới thiệu và hoàn tất không có thanh. */
export const SEGMENT_TOTAL = 4;
export const segmentIndex = (step: number): number | null => (step >= 1 && step <= SEGMENT_TOTAL ? step : null);

/** Dữ liệu minh họa ở trang giới thiệu theo design (không phải dữ liệu người dùng). */
export const INTRO_SAMPLES = {
  txns: [
    { key: 'coffee', amountMinor: -45_000 },
    { key: 'salary', amountMinor: 25_000_000 },
  ],
  budgets: [
    { key: 'food', usedMinor: 2_800_000, limitMinor: 4_000_000 },
    { key: 'shopping', usedMinor: 1_380_000, limitMinor: 1_500_000 },
  ],
  net: { netMinor: 248_600_000, assetMinor: 310_000_000, debtMinor: 61_400_000 },
} as const;
