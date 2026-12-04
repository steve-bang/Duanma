/**
 * Mục đích: băm mật khẩu PBKDF2-SHA256 cho React Native (không có WebCrypto) bằng @noble/hashes;
 * định dạng chuỗi lưu giống `pbkdf2Hasher` của @pfm/data để hai bản kiểm tra chéo được.
 * Quy tắc liên quan: 4.9 (hash mật khẩu bằng thuật toán phù hợp). Số vòng lấy từ cấu hình (D-11).
 * Phụ thuộc: @noble/hashes, @pfm/data (kiểu PasswordHasher).
 */
import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import type { PasswordHasher } from '@pfm/data';

const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const enc = (s: string) => new TextEncoder().encode(s);

/** @param randomBytes nguồn ngẫu nhiên an toàn (expo-crypto trên thiết bị) */
export function noblePasswordHasher(
  iterations: number,
  randomBytes: (n: number) => Uint8Array,
): PasswordHasher {
  return {
    async hash(password) {
      const salt = randomBytes(16);
      return `pbkdf2$${iterations}$${b64(salt)}$${b64(pbkdf2(sha256, enc(password), salt, { c: iterations, dkLen: 32 }))}`;
    },
    async verify(password, stored) {
      const [, it, salt, hash] = stored.split('$');
      if (!it || !salt || !hash) return false;
      const got = pbkdf2(sha256, enc(password), unb64(salt), { c: Number(it), dkLen: 32 });
      const want = unb64(hash);
      return got.length === want.length && got.every((v, i) => v === want[i]);
    },
  };
}
