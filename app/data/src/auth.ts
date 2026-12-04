/**
 * Mục đích: đăng ký/đăng nhập cục bộ bằng email + mật khẩu; băm mật khẩu qua giao diện thay được.
 * Quy tắc liên quan: AUTH (mật khẩu tối thiểu 8 ký tự gồm chữ và số), 4.9 (hash mật khẩu, không ghi log mật khẩu).
 * Phụ thuộc: ./driver, @pfm/config, @pfm/domain (DomainError).
 * Ghi chú: Face ID/vân tay là lớp thiết bị — dịch vụ này chỉ cần `unlockWithBiometric` do app cung cấp xác thực.
 */
import type { AppConfig } from '@pfm/config';
import { DomainError } from '@pfm/domain';
import type { SqlDriver } from './driver';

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

export class AuthService {
  constructor(
    private readonly db: SqlDriver,
    private readonly cfg: AppConfig,
    private readonly hasher: PasswordHasher,
    private readonly newId: () => string,
    private readonly nowIso: () => string,
  ) {}

  /** Tạo tài khoản người dùng; email trùng bị từ chối (không lộ thông tin khác). */
  async register(email: string, password: string): Promise<string> {
    const e = email.trim().toLowerCase();
    validateCredentials(e, password, this.cfg);
    if (this.db.all('SELECT 1 FROM users WHERE email=?', [e]).length > 0)
      throw new DomainError('invalid_input', 'email_taken');
    const id = this.newId();
    const now = this.nowIso();
    this.db.run(
      'INSERT INTO users (id,email,password_hash,version,created_at,updated_at) VALUES (?,?,?,1,?,?)',
      [id, e, await this.hasher.hash(password), now, now],
    );
    return id;
  }

  /** Đăng nhập; sai email hoặc mật khẩu đều trả cùng một lỗi (không lộ email nào tồn tại). */
  async login(email: string, password: string): Promise<string> {
    const r = this.db.all<{ id: string; password_hash: string }>(
      'SELECT id,password_hash FROM users WHERE email=? AND deleted_at IS NULL',
      [email.trim().toLowerCase()],
    )[0];
    if (!r || !(await this.hasher.verify(password, r.password_hash)))
      throw new DomainError('permission_denied');
    return r.id;
  }

  /** Đổi mật khẩu sau khi xác minh mật khẩu hiện tại. */
  async changePassword(userId: string, current: string, next: string): Promise<void> {
    const r = this.db.all<{ email: string; password_hash: string }>(
      'SELECT email,password_hash FROM users WHERE id=?',
      [userId],
    )[0];
    if (!r || !(await this.hasher.verify(current, r.password_hash)))
      throw new DomainError('permission_denied');
    validateCredentials(r.email, next, this.cfg);
    this.db.run('UPDATE users SET password_hash=?,version=version+1,updated_at=? WHERE id=?', [
      await this.hasher.hash(next),
      this.nowIso(),
      userId,
    ]);
  }

  /**
   * Xóa (vô hiệu hóa) tài khoản sau khi xác minh mật khẩu: không xóa cứng dữ liệu, chỉ đánh dấu và gỡ khỏi nhóm gia đình.
   * Chủ nhóm còn thành viên khác phải chuyển quyền hoặc giải tán trước (FAM-BR-012); chủ nhóm một mình thì giải tán nhóm.
   */
  async deleteAccount(userId: string, password: string): Promise<void> {
    const r = this.db.all<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id=? AND deleted_at IS NULL',
      [userId],
    )[0];
    if (!r || !(await this.hasher.verify(password, r.password_hash)))
      throw new DomainError('permission_denied');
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
        this.db.run(
          'UPDATE family_members SET removed_at=? WHERE group_id=? AND user_id=? AND removed_at IS NULL',
          [now, mem.group_id, userId],
        );
      }
      this.db.run(
        'UPDATE family_shared_accounts SET unshared_at=? WHERE owner_id=? AND unshared_at IS NULL',
        [now, userId],
      );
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
