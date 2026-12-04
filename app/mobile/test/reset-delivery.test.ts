import { describe, expect, it, vi } from 'vitest';
import { defaultConfig, resolveConfig } from '@pfm/config';
import { AuthService, createResetSender, migrate, pbkdf2Hasher } from '@pfm/data';
import { memoryDriver } from '../../data/test/helpers';
import { resolveResetDelivery } from '../src/logic/resetDelivery';

const base = defaultConfig.passwordReset.delivery;

describe('chọn kênh gửi mã theo môi trường', () => {
  it('có URL https → http; localhost http cũng được; URL http công khai bị bỏ qua', () => {
    expect(resolveResetDelivery({ isDev: false, url: 'https://mail.example.vn/otp' }, base)).toMatchObject({ mode: 'http', url: 'https://mail.example.vn/otp' });
    expect(resolveResetDelivery({ isDev: true, url: 'http://localhost:8080/otp' }, base).mode).toBe('http');
    expect(resolveResetDelivery({ isDev: false, url: 'http://evil.example/otp' }, base).mode).toBe('off');
  });
  it('phát triển → local; production thiếu cấu hình → off (không lộ mã); build thử nội bộ → local', () => {
    expect(resolveResetDelivery({ isDev: true }, base).mode).toBe('local');
    expect(resolveResetDelivery({ isDev: false }, base).mode).toBe('off');
    expect(resolveResetDelivery({ isDev: false, allowLocal: '1' }, base).mode).toBe('local');
  });
});

describe('gửi mã qua AuthService', () => {
  const mk = (delivery: Partial<typeof base>, fetchImpl?: Parameters<typeof createResetSender>[1]) => {
    const cfg = resolveConfig({ passwordHashIterations: 1000, passwordReset: { ...defaultConfig.passwordReset, delivery: { ...base, ...delivery } } });
    const db = memoryDriver();
    migrate(db);
    let n = 0;
    const a = new AuthService(db, cfg, pbkdf2Hasher(1000), () => `id${++n}`, () => '2026-12-04T00:00:00.000Z', undefined, createResetSender(cfg, fetchImpl));
    return a;
  };
  const reg = (a: AuthService) => a.register('s@x.vn', 'Abcdef12');

  it('http: POST đúng nội dung, mã KHÔNG trả về cho giao diện', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const a = mk({ mode: 'http', url: 'https://mail.example.vn/otp' }, f);
    await reg(a);
    const r = await a.requestPasswordReset('s@x.vn');
    expect(r.code).toBe('');
    const [url, init] = f.mock.calls[0]!;
    expect(url).toBe('https://mail.example.vn/otp');
    const body = JSON.parse(init.body);
    expect(body.email).toBe('s@x.vn');
    expect(body.code).toMatch(/^\d{6}$/);
    await a.verifyPasswordResetCode('s@x.vn', body.code); // mã đã gửi đi dùng được
  });
  it('email lạ: không gọi dịch vụ gửi và phản hồi giống nhau', async () => {
    const f = vi.fn().mockResolvedValue({ ok: true, status: 200 });
    const a = mk({ mode: 'http', url: 'https://mail.example.vn/otp' }, f);
    const r = await a.requestPasswordReset('la@x.vn');
    expect(f).not.toHaveBeenCalled();
    expect(r.code).toBe('');
  });
  it('dịch vụ lỗi/quá hạn không làm lộ email tồn tại (không ném lỗi)', async () => {
    for (const f of [vi.fn().mockRejectedValue(new Error('net')), vi.fn().mockResolvedValue({ ok: false, status: 500 })]) {
      const a = mk({ mode: 'http', url: 'https://mail.example.vn/otp' }, f);
      await reg(a);
      await expect(a.requestPasswordReset('s@x.vn')).resolves.toMatchObject({ code: '' });
    }
  });
  it('local trả mã để hiện trên máy; off không gửi và không lộ mã', async () => {
    const a = mk({ mode: 'local' });
    await reg(a);
    expect((await a.requestPasswordReset('s@x.vn')).code).toMatch(/^\d{6}$/);
    const b = mk({ mode: 'off' });
    await reg(b);
    expect((await b.requestPasswordReset('s@x.vn')).code).toBe('');
  });
});
