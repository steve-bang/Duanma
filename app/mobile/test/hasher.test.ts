/** Kiểm chéo: hàm băm RN (@noble) và hàm băm WebCrypto của @pfm/data phải đọc được chuỗi của nhau (cùng định dạng). */
import { describe, expect, it } from 'vitest';
import { pbkdf2Hasher } from '@pfm/data';
import { noblePasswordHasher } from '../src/runtime/hasher';

const rnd = (n: number) => crypto.getRandomValues(new Uint8Array(n));

describe('băm mật khẩu', () => {
  it('bản RN và bản WebCrypto tương thích hai chiều', async () => {
    const rn = noblePasswordHasher(1000, rnd);
    const web = pbkdf2Hasher(1000);
    const a = await rn.hash('matkhau123');
    const b = await web.hash('matkhau123');
    expect(await web.verify('matkhau123', a)).toBe(true);
    expect(await rn.verify('matkhau123', b)).toBe(true);
    expect(await rn.verify('sai', a)).toBe(false);
    expect(await rn.verify('x', 'rac')).toBe(false);
  });
});
