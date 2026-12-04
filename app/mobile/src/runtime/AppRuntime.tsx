/**
 * Mục đích: dựng dịch vụ (domain + dữ liệu cục bộ), quản lý phiên đăng nhập, khóa sinh trắc và nạp dữ liệu cho UI.
 * Quy tắc liên quan: 4.9 (phiên, kiểm soát truy cập), GBR-002, 4.7 (offline: chưa áp dụng ở giai đoạn local).
 * Phụ thuộc: expo-secure-store, expo-local-authentication, expo-crypto, @pfm/data, @pfm/config.
 * UI chỉ dùng hook trong file này; không gọi trực tiếp kho dữ liệu hay SQL.
 */
import { resolveConfig, type AppConfig } from '@pfm/config';
import { AuthService, LedgerService, Repos, RecurringService, type Clock } from '@pfm/data';
import {
  uuidv7,
  type Account,
  type Asset,
  type Category,
  type FxRate,
  type Liability,
  type Txn,
} from '@pfm/domain';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { t } from '@pfm/i18n';
import { localToday } from '@/logic/format';
import { stateFromError, type ScreenState } from '@/logic/screenState';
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
}
interface Runtime {
  cfg: AppConfig;
  status: SessionStatus;
  userId: string | null;
  auth: AuthService;
  /** Dịch vụ của người dùng đang đăng nhập (null khi chưa đăng nhập). */
  ledger: LedgerService | null;
  recurring: RecurringService | null;
  repos: Repos | null;
  biometricEnabled: boolean;
  signIn(userId: string): Promise<void>;
  signOut(): Promise<void>;
  unlock(): Promise<boolean>;
  setBiometric(on: boolean): Promise<boolean>;
  /** Tăng sau mỗi thay đổi dữ liệu để các màn nạp lại. */
  version: number;
  bump(): void;
}

const Ctx = createContext<Runtime | null>(null);
// Ngày "hôm nay" theo giờ máy người dùng (GEC-009), không theo UTC.
const clock: Clock = { now: () => new Date(), today: () => localToday(new Date()) };
const newId = () => uuidv7(Date.now(), (n) => Crypto.getRandomBytes(n));

export function AppRuntimeProvider({ children }: { children: React.ReactNode }) {
  // Cấu hình: mặc định + ghi đè (sau này lấy từ remote config). Số vòng băm hạ xuống để vừa với thiết bị.
  const cfg = useMemo(() => resolveConfig({ passwordHashIterations: 100_000 }), []);
  const db = useMemo(() => getDriver(), []);
  const auth = useMemo(
    () =>
      new AuthService(
        db,
        cfg,
        noblePasswordHasher(cfg.passwordHashIterations, (n) => Crypto.getRandomBytes(n)),
        newId,
        () => new Date().toISOString(),
      ),
    [db, cfg],
  );
  const [status, setStatus] = useState<SessionStatus>('booting');
  const [userId, setUserId] = useState<string | null>(null);
  const [biometricEnabled, setBio] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    (async () => {
      const uid = await SecureStore.getItemAsync(KEY_USER);
      const bio = (await SecureStore.getItemAsync(KEY_BIO)) === '1';
      setBio(bio);
      if (!uid) return setStatus('signedOut');
      setUserId(uid);
      setStatus(bio ? 'locked' : 'ready');
    })().catch(() => setStatus('signedOut'));
  }, []);

  const repos = useMemo(() => (userId ? new Repos(db, userId) : null), [db, userId]);
  const ledger = useMemo(
    () => (repos ? new LedgerService(repos, cfg, clock, newId) : null),
    [repos, cfg],
  );
  const recurring = useMemo(
    () => (repos && ledger ? new RecurringService(repos, ledger, cfg, clock, newId) : null),
    [repos, ledger, cfg],
  );

  const value: Runtime = {
    cfg,
    status,
    userId,
    auth,
    ledger,
    recurring,
    repos,
    biometricEnabled,
    version,
    bump: () => setVersion((v) => v + 1),
    async signIn(uid) {
      await SecureStore.setItemAsync(KEY_USER, uid);
      setUserId(uid);
      setStatus('ready');
    },
    async signOut() {
      await SecureStore.deleteItemAsync(KEY_USER);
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
    async setBiometric(on) {
      if (on) {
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
        },
      });
    } catch (e) {
      setState(stateFromError(e, true));
    }
  }, [repos, recurring]);
  useEffect(load, [load, version]);
  return { state, reload: bump };
}
