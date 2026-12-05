import { describe, expect, it } from 'vitest';
import { AuthService, migrate, pbkdf2Hasher } from '../src';
import { cfg, memoryDriver, newId } from './helpers';

const env = () => {
  const db = memoryDriver();
  migrate(db);
  const auth = new AuthService(
    db,
    cfg,
    pbkdf2Hasher(cfg.passwordHashIterations),
    newId,
    () => '2026-12-04T00:00:00.000Z',
  );
  return { db, auth };
};

describe('hồ sơ đăng ký (D-74)', () => {
  it('lưu tên hiển thị đã cắt khoảng trắng, thời điểm và phiên bản Điều khoản', async () => {
    const { db, auth } = env();
    const id = await auth.register('a@x.vn', 'matkhau123', {
      displayName: '  Sang ',
      termsAccepted: true,
    });
    expect(auth.profile(id)).toEqual({ email: 'a@x.vn', displayName: 'Sang' });
    const r = db.all<{ terms_accepted_at: string; terms_version: string }>(
      'SELECT terms_accepted_at,terms_version FROM users WHERE id=?',
      [id],
    )[0];
    expect(r).toEqual({
      terms_accepted_at: '2026-12-04T00:00:00.000Z',
      terms_version: cfg.legal.termsVersion,
    });
  });
  it('không truyền hồ sơ: tên trống, không ghi nhận đồng ý (tương thích cách gọi cũ)', async () => {
    const { db, auth } = env();
    const id = await auth.register('b@x.vn', 'matkhau123');
    expect(auth.profile(id)).toEqual({ email: 'b@x.vn' });
    const r = db.all<{ terms_accepted_at: string | null }>(
      'SELECT terms_accepted_at FROM users WHERE id=?',
      [id],
    )[0];
    expect(r?.terms_accepted_at).toBeNull();
  });
  it('tên quá dài theo cấu hình bị từ chối, không tạo tài khoản', async () => {
    const { db, auth } = env();
    await expect(
      auth.register('c@x.vn', 'matkhau123', { displayName: 'x'.repeat(cfg.nameMaxLength + 1) }),
    ).rejects.toMatchObject({ code: 'invalid_input' });
    expect(db.all('SELECT 1 FROM users WHERE email=?', ['c@x.vn'])).toHaveLength(0);
  });
});
