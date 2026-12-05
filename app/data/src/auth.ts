/**
 * Mục đích: đăng ký/đăng nhập cục bộ bằng email + mật khẩu; băm mật khẩu qua giao diện thay được.
 * Quy tắc liên quan: AUTH (mật khẩu tối thiểu 8 ký tự gồm chữ và số), 4.9 (hash mật khẩu, không ghi log mật khẩu).
 * Phụ thuộc: ./driver, @pfm/config, @pfm/domain (DomainError).
 * Ghi chú: Face ID/vân tay là lớp thiết bị — dịch vụ này chỉ cần `unlockWithBiometric` do app cung cấp xác thực.
 */
import type { AppConfig } from '@pfm/config';
import { DomainError } from '@pfm/domain';
import type { SqlDriver } from './driver';
import type { ResetCodeSender } from './resetDelivery';

export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, stored: string): Promise<boolean>;
}

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** PBKDF2-SHA256 qua WebCrypto (Node, trình duyệt). Trên React Native cần bản cài đặt riêng cùng giao diện. */
export function pbkdf2Hasher(iterations: number): PasswordHasher {
  const derive = async (pw: string, salt: Uint8Array<ArrayBuffer>, it: number) => {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(pw),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it },
      key,
      256,
    );
    return new Uint8Array(bits);
  };
  return {
    async hash(password) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      return `pbkdf2$${iterations}$${b64(salt)}$${b64(await derive(password, salt, iterations))}`;
    },
    async verify(password, stored) {
      const [, it, salt, hash] = stored.split('$');
      if (!it || !salt || !hash) return false;
      const got = await derive(password, unb64(salt), Number(it));
      const want = unb64(hash);
      return got.length === want.length && got.every((v, i) => v === want[i]);
    },
  };
}

/** Kiểm tra email và độ mạnh mật khẩu theo cấu hình. */
export function validateCredentials(email: string, password: string, cfg: AppConfig): void {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new DomainError('invalid_input', 'email');
  if (password.length < cfg.passwordMinLength || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    throw new DomainError('invalid_input', 'weak_password');
}

/** Đăng nhập bị từ chối (AUTH-10): còn bao nhiêu lần thử, hoặc đang khóa tạm đến khi nào. Cùng mã `permission_denied` với sai thông tin. */
export class LoginRejected extends DomainError {
  constructor(
    public readonly remainingAttempts: number,
    public readonly lockedUntil?: string,
  ) {
    super('permission_denied', lockedUntil ? 'locked' : 'bad_credentials');
    this.name = 'LoginRejected';
  }
}

export class AuthService {
  constructor(
    private readonly db: SqlDriver,
    private readonly cfg: AppConfig,
    private readonly hasher: PasswordHasher,
    private readonly newId: () => string,
    private readonly nowIso: () => string,
    /** Nguồn ngẫu nhiên an toàn (expo-crypto trên thiết bị); mặc định WebCrypto. */
    private readonly randomBytes: (n: number) => Uint8Array = (n) =>
      crypto.getRandomValues(new Uint8Array(n)),
    /** Kênh gửi mã đặt lại mật khẩu; không có thì chỉ trả mã cho người gọi (test). */
    private readonly sender?: ResetCodeSender,
  ) {}

  /** Mã số ngẫu nhiên đủ `len` chữ số (loại bỏ thiên lệch bằng cách lấy từng chữ số từ byte < 250). */
  private randomCode(len: number): string {
    let out = '';
    while (out.length < len)
      for (const b of this.randomBytes(len * 2))
        if (b < 250 && out.length < len) out += String(b % 10);
    return out;
  }

  /** Ghi mật khẩu mới vào lịch sử (dùng cho quy tắc "khác mật khẩu gần đây"). */
  private recordPassword(userId: string, hash: string, now: string): void {
    this.db.run(
      'INSERT INTO password_history (id,user_id,password_hash,created_at) VALUES (?,?,?,?)',
      [this.newId(), userId, hash, now],
    );
  }

  /** Mật khẩu mới phải khác mật khẩu hiện tại và `passwordHistoryCount` mật khẩu gần nhất (AUTH-BR-004). */
  private async assertNotRecent(userId: string, password: string): Promise<void> {
    const cur = this.db.all<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id=?',
      [userId],
    )[0];
    const old = this.db.all<{ password_hash: string }>(
      'SELECT password_hash FROM password_history WHERE user_id=? ORDER BY created_at DESC, rowid DESC LIMIT ?',
      [userId, this.cfg.passwordHistoryCount],
    );
    for (const r of [...(cur ? [cur] : []), ...old])
      if (await this.hasher.verify(password, r.password_hash))
        throw new DomainError('invalid_input', 'password_recent');
  }

  /**
   * Bước 1 đặt lại mật khẩu (AUTH-05): luôn trả kết quả giống nhau dù email có tồn tại hay không (không lộ tài khoản).
   * Có tài khoản thì lưu mã (băm) kèm hạn dùng rồi gửi qua `sender`; gửi lại quá sớm bị từ chối.
   * Lỗi gửi KHÔNG ném ra (tránh lộ email có tồn tại); người dùng gửi lại sau thời gian chờ.
   * @returns thời điểm hết hạn; `code` chỉ có giá trị khi không có bộ gửi hoặc bộ gửi ở chế độ `local` (phát triển), còn lại là ''
   */
  async requestPasswordReset(email: string): Promise<{ code: string; expiresAt: string }> {
    const e = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new DomainError('invalid_input', 'email');
    const pr = this.cfg.passwordReset;
    const now = this.nowIso();
    const expiresAt = new Date(Date.parse(now) + pr.ttlMinutes * 60_000).toISOString();
    const code = this.randomCode(pr.codeLength);
    const u = this.db.all<{ id: string }>(
      'SELECT id FROM users WHERE email=? AND deleted_at IS NULL',
      [e],
    )[0];
    const shown = !this.sender || this.sender.revealsCode ? code : '';
    if (!u) {
      await this.hasher.hash(code); // cân bằng thời gian xử lý để không lộ email có tồn tại
      return { code: shown, expiresAt };
    }
    const last = this.db.all<{ created_at: string }>(
      'SELECT created_at FROM password_resets WHERE user_id=? ORDER BY created_at DESC LIMIT 1',
      [u.id],
    )[0];
    // Gửi lại quá sớm: im lặng (không gửi mã mới, không báo lỗi) để kết quả giống hệt email lạ — không lộ tài khoản.
    // Giao diện đã khóa nút gửi lại trong thời gian chờ nên người dùng bình thường không gặp trường hợp này.
    if (last && Date.parse(now) - Date.parse(last.created_at) < pr.resendSeconds * 1000)
      return { code: '', expiresAt };
    const codeHash = await this.hasher.hash(code);
    this.db.transaction(() => {
      // Mã mới thay thế mọi mã cũ chưa dùng (tránh mã cũ còn hạn dùng lại được sau khi mã mới đã dùng).
      this.db.run('UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL', [
        now,
        u.id,
      ]);
      this.db.run(
        'INSERT INTO password_resets (id,user_id,code_hash,expires_at,attempts,created_at) VALUES (?,?,?,?,0,?)',
        [this.newId(), u.id, codeHash, expiresAt, now],
      );
    });
    try {
      await this.sender?.send({ email: e, code, expiresAt, ttlMinutes: pr.ttlMinutes });
    } catch {
      /* im lặng có chủ đích: xem ghi chú ở trên */
    }
    return { code: shown, expiresAt };
  }

  /** Tìm mã đang có hiệu lực của email và kiểm tra hạn, số lần; mã đúng thì trả bản ghi, sai thì tăng số lần nhập sai. */
  private async checkResetCode(
    email: string,
    code: string,
  ): Promise<{ id: string; userId: string }> {
    const e = email.trim().toLowerCase();
    const pr = this.cfg.passwordReset;
    const now = this.nowIso();
    const row = this.db.all<{
      id: string;
      user_id: string;
      code_hash: string;
      expires_at: string;
      attempts: number;
    }>(
      `SELECT r.id,r.user_id,r.code_hash,r.expires_at,r.attempts FROM password_resets r
       JOIN users u ON u.id=r.user_id WHERE u.email=? AND u.deleted_at IS NULL AND r.used_at IS NULL
       ORDER BY r.created_at DESC LIMIT 1`,
      [e],
    )[0];
    if (!row) throw new DomainError('invalid_input', 'code_invalid');
    if (Date.parse(now) > Date.parse(row.expires_at))
      throw new DomainError('invalid_input', 'code_expired');
    if (row.attempts >= pr.maxAttempts) throw new DomainError('invalid_input', 'too_many');
    if (!(await this.hasher.verify(code.trim(), row.code_hash))) {
      this.db.run('UPDATE password_resets SET attempts=attempts+1 WHERE id=?', [row.id]);
      throw new DomainError('invalid_input', 'code_invalid');
    }
    return { id: row.id, userId: row.user_id };
  }

  /**
   * Bước 2 (AUTH-04): kiểm tra mã còn hạn, chưa dùng, chưa quá số lần nhập sai; chưa đổi mật khẩu và chưa đánh dấu đã dùng.
   * Mã sai tính vào số lần nhập sai.
   */
  async verifyPasswordResetCode(email: string, code: string): Promise<void> {
    await this.checkResetCode(email, code);
  }

  /**
   * Bước 3 (AUTH-06): kiểm tra lại mã, mật khẩu mới đủ mạnh và khác mật khẩu gần đây; hợp lệ thì đặt mật khẩu mới,
   * đánh dấu mã đã dùng và gỡ khóa đăng nhập tạm của email này. Mã sai/hết hạn/email lạ đều trả lỗi chung `code_invalid`
   * (hết hạn và quá số lần có lỗi riêng để hướng dẫn gửi lại). Dữ liệu tài chính không bị ảnh hưởng.
   */
  async confirmPasswordReset(email: string, code: string, newPassword: string): Promise<string> {
    const e = email.trim().toLowerCase();
    const now = this.nowIso();
    const { userId } = await this.checkResetCode(e, code);
    validateCredentials(e, newPassword, this.cfg);
    await this.assertNotRecent(userId, newPassword);
    const hash = await this.hasher.hash(newPassword);
    this.db.transaction(() => {
      this.db.run('UPDATE password_resets SET used_at=? WHERE user_id=? AND used_at IS NULL', [
        now,
        userId,
      ]);
      this.db.run('UPDATE users SET password_hash=?,version=version+1,updated_at=? WHERE id=?', [
        hash,
        now,
        userId,
      ]);
      this.recordPassword(userId, hash, now);
      this.db.run('DELETE FROM login_attempts WHERE email=?', [e]);
    });
    return userId;
  }

  /** Tạo tài khoản người dùng; email trùng bị từ chối (không lộ thông tin khác). */
  async register(
    email: string,
    password: string,
    profile: { displayName?: string; termsAccepted?: boolean } = {},
  ): Promise<string> {
    const e = email.trim().toLowerCase();
    validateCredentials(e, password, this.cfg);
    const displayName = profile.displayName?.trim() || null;
    if (displayName && displayName.length > this.cfg.nameMaxLength)
      throw new DomainError('invalid_input', 'name_too_long');
    if (this.db.all('SELECT 1 FROM users WHERE email=?', [e]).length > 0)
      throw new DomainError('invalid_input', 'email_taken');
    const id = this.newId();
    const now = this.nowIso();
    const hash = await this.hasher.hash(password);
    this.db.transaction(() => {
      this.db.run(
        'INSERT INTO users (id,email,password_hash,version,created_at,updated_at,display_name,terms_accepted_at,terms_version) VALUES (?,?,?,1,?,?,?,?,?)',
        [
          id,
          e,
          hash,
          now,
          now,
          displayName,
          profile.termsAccepted ? now : null,
          profile.termsAccepted ? this.cfg.legal.termsVersion : null,
        ],
      );
      this.recordPassword(id, hash, now);
    });
    return id;
  }

  /** Hồ sơ hiển thị của người dùng: email và tên hiển thị (nếu có). */
  profile(userId: string): { email: string; displayName?: string } | undefined {
    const r = this.db.all<{ email: string; display_name: string | null }>(
      'SELECT email,display_name FROM users WHERE id=? AND deleted_at IS NULL',
      [userId],
    )[0];
    return r
      ? { email: r.email, ...(r.display_name ? { displayName: r.display_name } : {}) }
      : undefined;
  }

  /**
   * Đăng nhập; sai email hoặc mật khẩu đều trả cùng một lỗi (không lộ email nào tồn tại).
   * AUTH-BR-006: sai liên tiếp `login.maxFailedAttempts` lần thì tạm khóa `login.lockMinutes` phút (tính theo email, kể cả email chưa đăng ký,
   * để không lộ tài khoản). Đang khóa thì từ chối cả khi mật khẩu đúng. Đăng nhập thành công hoặc đặt lại mật khẩu xóa bộ đếm.
   * @throws LoginRejected còn bao nhiêu lần thử hoặc thời điểm mở khóa
   */
  async login(email: string, password: string): Promise<string> {
    const e = email.trim().toLowerCase();
    const r = this.db.all<{ id: string; password_hash: string }>(
      'SELECT id,password_hash FROM users WHERE email=? AND deleted_at IS NULL',
      [e],
    )[0];
    await this.checkPassword(e, password, r?.password_hash);
    return r!.id;
  }

  /**
   * Kiểm tra mật khẩu có tính khóa tạm theo email (dùng chung cho đăng nhập và các thao tác nhạy cảm).
   * `stored` rỗng = email không tồn tại (vẫn băm để cân bằng thời gian). Thành công xóa bộ đếm.
   * @throws LoginRejected
   */
  private async checkPassword(
    e: string,
    password: string,
    stored: string | undefined,
  ): Promise<void> {
    const now = this.nowIso();
    const { maxFailedAttempts, lockMinutes } = this.cfg.login;
    const att = this.db.all<{ failed: number; locked_until: string | null }>(
      'SELECT failed,locked_until FROM login_attempts WHERE email=?',
      [e],
    )[0];
    if (att?.locked_until && Date.parse(att.locked_until) > Date.parse(now))
      throw new LoginRejected(0, att.locked_until);
    if (!stored) await this.hasher.hash(password); // cân bằng thời gian xử lý, không lộ email có tồn tại
    if (!stored || !(await this.hasher.verify(password, stored))) {
      const failed =
        (att?.locked_until && Date.parse(att.locked_until) <= Date.parse(now)
          ? 0
          : (att?.failed ?? 0)) + 1;
      if (failed >= maxFailedAttempts) {
        const until = new Date(Date.parse(now) + lockMinutes * 60_000).toISOString();
        this.setAttempts(e, 0, until, now);
        throw new LoginRejected(0, until);
      }
      this.setAttempts(e, failed, null, now);
      throw new LoginRejected(maxFailedAttempts - failed);
    }
    this.db.run('DELETE FROM login_attempts WHERE email=?', [e]);
  }

  /**
   * Xác minh lại mật khẩu của người đang đăng nhập (mở khóa app, đổi mật khẩu, xóa tài khoản).
   * Dùng chung bộ đếm sai/khóa tạm với đăng nhập để không dò mật khẩu vô hạn từ phiên đang mở.
   * @throws LoginRejected | DomainError permission_denied nếu tài khoản không còn
   */
  async verifyPassword(userId: string, password: string): Promise<void> {
    const r = this.db.all<{ email: string; password_hash: string }>(
      'SELECT email,password_hash FROM users WHERE id=? AND deleted_at IS NULL',
      [userId],
    )[0];
    if (!r) throw new DomainError('permission_denied');
    await this.checkPassword(r.email, password, r.password_hash);
  }

  private setAttempts(
    email: string,
    failed: number,
    lockedUntil: string | null,
    now: string,
  ): void {
    this.db.run(
      `INSERT INTO login_attempts (email,failed,locked_until,updated_at) VALUES (?,?,?,?)
       ON CONFLICT(email) DO UPDATE SET failed=excluded.failed,locked_until=excluded.locked_until,updated_at=excluded.updated_at`,
      [email, failed, lockedUntil, now],
    );
  }

  /** Thời điểm đổi mật khẩu gần nhất (ISO); null nếu chưa đổi lần nào kể từ khi đăng ký (SET-03). */
  passwordLastChanged(userId: string): string | null {
    const rows = this.db.all<{ created_at: string }>(
      'SELECT created_at FROM password_history WHERE user_id=? ORDER BY created_at DESC',
      [userId],
    );
    return rows.length > 1 ? (rows[0]?.created_at ?? null) : null;
  }

  /** Đổi mật khẩu sau khi xác minh mật khẩu hiện tại. */
  async changePassword(userId: string, current: string, next: string): Promise<void> {
    await this.verifyPassword(userId, current);
    const r = this.db.all<{ email: string }>('SELECT email FROM users WHERE id=?', [userId])[0]!;
    validateCredentials(r.email, next, this.cfg);
    await this.assertNotRecent(userId, next);
    const hash = await this.hasher.hash(next);
    const now = this.nowIso();
    this.db.transaction(() => {
      this.db.run('UPDATE users SET password_hash=?,version=version+1,updated_at=? WHERE id=?', [
        hash,
        now,
        userId,
      ]);
      this.recordPassword(userId, hash, now);
    });
  }

  /**
   * Xóa (vô hiệu hóa) tài khoản sau khi xác minh mật khẩu: không xóa cứng dữ liệu, chỉ đánh dấu và gỡ khỏi nhóm gia đình.
   * Chủ nhóm còn thành viên khác phải chuyển quyền hoặc giải tán trước (FAM-BR-012); chủ nhóm một mình thì giải tán nhóm.
   */
  async deleteAccount(userId: string, password: string): Promise<void> {
    await this.verifyPassword(userId, password);
    const email = this.db.all<{ email: string }>('SELECT email FROM users WHERE id=?', [userId])[0]!
      .email;
    const now = this.nowIso();
    this.db.transaction(() => {
      const mem = this.db.all<{ group_id: string; role: string }>(
        `SELECT m.group_id,m.role FROM family_members m JOIN family_groups g ON g.id=m.group_id
         WHERE m.user_id=? AND m.removed_at IS NULL AND g.deleted_at IS NULL`,
        [userId],
      )[0];
      if (mem) {
        const others = this.db.all(
          'SELECT 1 FROM family_members WHERE group_id=? AND user_id<>? AND removed_at IS NULL',
          [mem.group_id, userId],
        ).length;
        if (mem.role === 'owner' && others > 0)
          throw new DomainError('permission_denied', 'owner_transfer');
        if (mem.role === 'owner')
          this.db.run(
            'UPDATE family_groups SET deleted_at=?,updated_at=?,version=version+1 WHERE id=?',
            [now, now, mem.group_id],
          );
        if (mem.role === 'owner')
          this.db.run(
            "UPDATE family_invites SET status='declined' WHERE group_id=? AND status='pending'",
            [mem.group_id],
          );
        this.db.run(
          'UPDATE family_members SET removed_at=? WHERE group_id=? AND user_id=? AND removed_at IS NULL',
          [now, mem.group_id, userId],
        );
      }
      this.db.run(
        'UPDATE family_shared_accounts SET unshared_at=? WHERE owner_id=? AND unshared_at IS NULL',
        [now, userId],
      );
      // Dọn dấu vết xác thực (băm mật khẩu cũ, mã đặt lại, bộ đếm đăng nhập sai theo email); đây không phải dữ liệu tài chính.
      this.db.run('DELETE FROM password_history WHERE user_id=?', [userId]);
      this.db.run('DELETE FROM password_resets WHERE user_id=?', [userId]);
      this.db.run('DELETE FROM login_attempts WHERE email=?', [email]);
      // Ẩn danh hóa thông tin đăng nhập (giảm dữ liệu cá nhân, giải phóng email); dữ liệu tài chính giữ nguyên.
      this.db.run(
        "UPDATE users SET email=?,password_hash='!',deleted_at=?,updated_at=?,version=version+1 WHERE id=?",
        [`deleted+${userId}@deleted.invalid`, now, now, userId],
      );
    });
  }

  /**
   * Mở khóa bằng Face ID/vân tay: thiết bị đã xác thực sinh trắc; chỉ cho phép khi cờ tính năng bật.
   * @param authenticate hàm của thiết bị trả true nếu xác thực thành công
   */
  async unlockWithBiometric(authenticate: () => Promise<boolean>): Promise<boolean> {
    if (!this.cfg.featureFlags.biometricLogin) return false;
    return authenticate();
  }
}
