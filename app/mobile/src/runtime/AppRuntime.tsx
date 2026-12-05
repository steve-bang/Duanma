/**
 * Mục đích: dựng dịch vụ (domain + dữ liệu cục bộ), quản lý phiên đăng nhập, khóa sinh trắc và nạp dữ liệu cho UI.
 * Quy tắc liên quan: 4.9 (phiên, kiểm soát truy cập), GBR-002, 4.7 (offline: chưa áp dụng ở giai đoạn local).
 * Phụ thuộc: expo-secure-store, expo-local-authentication, expo-crypto, @pfm/data, @pfm/config.
 * UI chỉ dùng hook trong file này; không gọi trực tiếp kho dữ liệu hay SQL.
 */
import { defaultConfig, resolveConfig, type AppConfig } from '@pfm/config';
import {
  AuthService,
  FamilyService,
  LedgerService,
  PlanService,
  Repos,
  RecurringService,
  WealthService,
  type Clock,
  createResetSender,
  parseBackup,
  restoreUserData,
  type RestoreSummary,
} from '@pfm/data';
import {
  uuidv7,
  type Account,
  type Asset,
  type AssetValuation,
  type Budget,
  DomainError,
  type Category,
  type Contribution,
  type FxRate,
  type Goal,
  type Liability,
  type LiabilityChange,
  type Occurrence,
  type RecurringRule,
  type Txn,
} from '@pfm/domain';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { codeLabel } from '@/logic/labels';
import { resolveOnboarding, type OnboardingState } from '@/logic/onboardingVm';
import { loadOnboarding, saveOnboarding } from './onboardingPref';
import { AppState } from 'react-native';
import { shouldAutoLock } from '@/logic/session';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { t } from '@pfm/i18n';
import { configureAmountSuffixes, configureTimeZone, localToday } from '@/logic/format';
import { stateFromError, type ScreenState } from '@/logic/screenState';
import { loadInter } from '@/theme/fontState';
import { loadThemePref } from '@/theme/preference';
import { loadHideBalances } from './privacyPref';
import { loadViewMode } from './viewModePref';
import { resolveResetDelivery } from '@/logic/resetDelivery';
import { getDriver } from './db';
import { noblePasswordHasher } from './hasher';

const KEY_USER = 'pfm.session.user';
const KEY_BIO = 'pfm.session.biometric';

export type SessionStatus = 'booting' | 'signedOut' | 'locked' | 'ready';
export interface Data {
  accounts: Account[];
  categories: Category[];
  txns: Txn[];
  assets: Asset[];
  liabilities: Liability[];
  rates: FxRate[];
  budgets: Budget[];
  goals: Goal[];
  contributions: Contribution[];
  assetValuations: AssetValuation[];
  liabilityChanges: LiabilityChange[];
  rules: RecurringRule[];
  occurrences: Occurrence[];
}
interface Runtime {
  cfg: AppConfig;
  status: SessionStatus;
  userId: string | null;
  auth: AuthService;
  /** Dịch vụ của người dùng đang đăng nhập (null khi chưa đăng nhập). */
  ledger: LedgerService | null;
  recurring: RecurringService | null;
  /** Dịch vụ ngân sách và mục tiêu (null khi chưa đăng nhập). */
  plan: PlanService | null;
  /** Dịch vụ tài sản và khoản nợ (null khi chưa đăng nhập). */
  wealth: WealthService | null;
  /** Dịch vụ nhóm gia đình cục bộ (null khi chưa đăng nhập). */
  family: FamilyService | null;
  repos: Repos | null;
  /** Tiến độ Onboarding: null khi đang nạp, số = bước dở dang, 'done' = đã xong. */
  onboarding: OnboardingState | null;
  setOnboarding(s: OnboardingState): void;
  biometricEnabled: boolean;
  signIn(userId: string): Promise<void>;
  signOut(): Promise<void>;
  unlock(): Promise<boolean>;
  /** Mở khóa bằng mật khẩu tài khoản (dự phòng khi sinh trắc không dùng được); ném LoginRejected/DomainError khi sai. */
  unlockWithPassword(password: string): Promise<void>;
  setBiometric(on: boolean): Promise<boolean>;
  /** Tăng sau mỗi thay đổi dữ liệu để các màn nạp lại. */
  version: number;
  bump(): void;
  /** Khôi phục từ văn bản sao lưu JSON; `dryRun` chỉ kiểm tra và đếm. Ném DomainError khi tệp không dùng được. */
  restoreBackup(text: string, dryRun: boolean): RestoreSummary;
}

const Ctx = createContext<Runtime | null>(null);
// Ngày "hôm nay" theo giờ máy người dùng (GEC-009), không theo UTC.
const clock: Clock = { now: () => new Date(), today: () => localToday(new Date()) };
const newId = () => uuidv7(Date.now(), (n) => Crypto.getRandomBytes(n));

export function AppRuntimeProvider({ children }: { children: React.ReactNode }) {
  // Cấu hình: mặc định + ghi đè (sau này lấy từ remote config). Số vòng băm hạ xuống để vừa với thiết bị.
  const cfg = useMemo(
    () =>
      resolveConfig({
        passwordHashIterations: 100_000,
        passwordReset: {
          ...defaultConfig.passwordReset,
          // Chọn kênh gửi mã theo môi trường build (biến EXPO_PUBLIC_* được nhúng lúc build).
          delivery: resolveResetDelivery(
            {
              isDev: __DEV__,
              url: process.env.EXPO_PUBLIC_RESET_DELIVERY_URL,
              allowLocal: process.env.EXPO_PUBLIC_ALLOW_LOCAL_RESET_CODE,
            },
            defaultConfig.passwordReset.delivery,
          ),
        },
      }),
    [],
  );
  configureTimeZone(cfg.timezone); // ranh giới ngày/tháng theo múi giờ cấu hình, không theo máy
  configureAmountSuffixes(cfg.txn.amountSuffixes); // ô nhập tiền ở mọi màn hiểu 5tr, 50k...
  const db = useMemo(() => getDriver(), []);
  const auth = useMemo(
    () =>
      new AuthService(
        db,
        cfg,
        noblePasswordHasher(cfg.passwordHashIterations, (n) => Crypto.getRandomBytes(n)),
        newId,
        () => new Date().toISOString(),
        (n) => Crypto.getRandomBytes(n),
        createResetSender(cfg),
      ),
    [db, cfg],
  );
  const [status, setStatus] = useState<SessionStatus>('booting');
  const [userId, setUserId] = useState<string | null>(null);
  const [biometricEnabled, setBio] = useState(false);
  const [version, setVersion] = useState(0);
  const [onboarding, setOnboardingState] = useState<OnboardingState | null>(null);

  useEffect(() => {
    void loadThemePref();
    void loadHideBalances();
    void loadViewMode();
    void loadInter();
    (async () => {
      const uid = await SecureStore.getItemAsync(KEY_USER);
      const bio = (await SecureStore.getItemAsync(KEY_BIO)) === '1';
      setBio(bio);
      if (!uid) return setStatus('signedOut');
      setUserId(uid);
      setStatus(bio ? 'locked' : 'ready');
    })().catch(() => setStatus('signedOut'));
  }, []);

  // Khóa lại khi quay về từ nền sau `security.autoLockSeconds` (chỉ khi người dùng bật khóa). Chỉ tính trạng thái 'background'
  // (không tính 'inactive' — hộp thoại Face ID cũng làm app tạm inactive).
  useEffect(() => {
    let backgroundedAt: number | null = null;
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') backgroundedAt ??= Date.now();
      else if (st === 'active') {
        if (shouldAutoLock(backgroundedAt, Date.now(), cfg.security.autoLockSeconds, biometricEnabled))
          setStatus((s) => (s === 'ready' ? 'locked' : s));
        backgroundedAt = null;
      }
    });
    return () => sub.remove();
  }, [biometricEnabled, cfg]);

  const repos = useMemo(() => (userId ? new Repos(db, userId) : null), [db, userId]);
  const ledger = useMemo(
    () => (repos ? new LedgerService(repos, cfg, clock, newId) : null),
    [repos, cfg],
  );
  // D-10: nạp danh mục mặc định một lần cho người dùng mới (tên theo i18n, mã theo cấu hình).
  useEffect(() => {
    if (!ledger) return;
    const item = (code: string, type: 'expense' | 'income') => ({
      name: codeLabel('category.default', code),
      type,
      ...cfg.categoryStyle.defaults[code],
    });
    const items = [
      ...cfg.defaultCategories.expense.map((c) => item(c, 'expense')),
      ...cfg.defaultCategories.income.map((c) => item(c, 'income')),
    ];
    if (ledger.seedDefaultCategories(items) > 0) setVersion((v) => v + 1);
    // Người dùng cũ: gán biểu tượng/màu cho danh mục mặc định đã có (chỉ khi chưa có kiểu).
    ledger.backfillDefaultCategoryStyles(
      items.flatMap((i) => (i.icon && i.color ? [{ ...i, icon: i.icon, color: i.color }] : [])),
    );
  }, [ledger, cfg]);
  const recurring = useMemo(
    () => (repos && ledger ? new RecurringService(repos, ledger, cfg, clock, newId) : null),
    [repos, ledger, cfg],
  );

  // Nạp tiến độ Onboarding của người dùng hiện tại; người dùng cũ đã có tài khoản được coi là đã xong.
  useEffect(() => {
    if (!userId || !repos) return setOnboardingState(null);
    let alive = true;
    void loadOnboarding(userId).then((stored) => {
      if (alive) setOnboardingState(resolveOnboarding(stored, repos.listAccounts().length > 0));
    });
    return () => {
      alive = false;
    };
  }, [userId, repos]);
  const plan = useMemo(
    () => (repos ? new PlanService(repos, cfg, clock, newId) : null),
    [repos, cfg],
  );

  const wealth = useMemo(
    () => (repos ? new WealthService(repos, cfg, clock, newId) : null),
    [repos, cfg],
  );

  const family = useMemo(
    () => (userId ? new FamilyService(db, userId, cfg, clock, newId) : null),
    [db, userId, cfg],
  );

  const value: Runtime = {
    cfg,
    status,
    userId,
    auth,
    ledger,
    recurring,
    plan,
    wealth,
    family,
    repos,
    onboarding,
    setOnboarding(s) {
      setOnboardingState(s);
      if (userId) void saveOnboarding(userId, s);
    },
    biometricEnabled,
    version,
    bump: () => setVersion((v) => v + 1),
    restoreBackup(text, dryRun) {
      if (!repos || !userId) throw new DomainError('permission_denied');
      const r = restoreUserData(
        db,
        repos,
        userId,
        parseBackup(text, cfg.restoreMaxChars),
        new Date().toISOString(),
        dryRun,
        {
          currencies: cfg.currencies.map((c) => c.code),
          nameMaxLength: cfg.nameMaxLength,
          categoryIcons: cfg.categoryStyle.icons,
          categoryColors: cfg.categoryStyle.colors,
        },
      );
      if (!dryRun) setVersion((v) => v + 1);
      return r;
    },
    async signIn(uid) {
      await SecureStore.setItemAsync(KEY_USER, uid);
      setUserId(uid);
      setStatus('ready');
    },
    async signOut() {
      await SecureStore.deleteItemAsync(KEY_USER);
      // Khóa sinh trắc là thiết lập của người dùng vừa đăng xuất, không để lại cho người đăng nhập sau.
      await SecureStore.deleteItemAsync(KEY_BIO);
      setBio(false);
      setUserId(null);
      setStatus('signedOut');
    },
    async unlock() {
      const ok = await auth.unlockWithBiometric(async () => {
        const r = await LocalAuthentication.authenticateAsync({
          promptMessage: t('auth.biometric.reason'),
        });
        return r.success;
      });
      if (ok) setStatus('ready');
      return ok;
    },
    async unlockWithPassword(password) {
      if (!userId) throw new DomainError('permission_denied');
      await auth.verifyPassword(userId, password);
      setStatus('ready');
    },
    async setBiometric(on) {
      if (on) {
        if (!cfg.featureFlags.biometricLogin) return false;
        const has = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        if (!has || !enrolled) return false;
        const r = await LocalAuthentication.authenticateAsync({
          promptMessage: t('auth.biometric.reason'),
        });
        if (!r.success) return false;
      }
      await SecureStore.setItemAsync(KEY_BIO, on ? '1' : '0');
      setBio(on);
      return true;
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRuntime(): Runtime {
  const v = useContext(Ctx);
  if (!v) throw new Error('AppRuntimeProvider missing');
  return v;
}

/** Nạp toàn bộ dữ liệu của người dùng; tự nạp lại khi `version` đổi. Trả trạng thái màn hình thống nhất. */
export function useData(): { state: ScreenState<Data>; reload(): void } {
  const { repos, recurring, version, bump } = useRuntime();
  const [state, setState] = useState<ScreenState<Data>>({ kind: 'loading' });
  const load = useCallback(() => {
    if (!repos) return;
    try {
      recurring?.run(); // sinh các lần định kỳ đến hạn trước khi hiển thị
      setState({
        kind: 'ready',
        data: {
          accounts: repos.listAccounts(),
          categories: repos.listCategories(),
          txns: repos.listTxns(),
          assets: repos.listAssets(),
          liabilities: repos.listLiabilities(),
          rates: repos.listRates(),
          budgets: repos.listBudgets(),
          goals: repos.listGoals(),
          contributions: repos.listContributions(),
          assetValuations: repos.listAssetValuations(),
          liabilityChanges: repos.listLiabilityChanges(),
          rules: repos.listRules(),
          occurrences: repos.listOccurrences(),
        },
      });
    } catch (e) {
      setState(stateFromError(e, true));
    }
  }, [repos, recurring]);
  useEffect(load, [load, version]);
  return { state, reload: bump };
}
