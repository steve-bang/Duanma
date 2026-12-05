import { describe, expect, it } from 'vitest';
import { DomainError, type RecurringRule } from '@pfm/domain';
import { AuthService, LedgerService, LoginRejected, migrate, pbkdf2Hasher, Repos } from '../src';
import { cfg, clock, memoryDriver, newId, setup } from './helpers';

const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as DomainError).code;
  }
  return undefined;
};
const M = 1_000_000;

function seed() {
  const s = setup();
  const bank = s.ledger.createAccount({
    name: 'Techcombank',
    kind: 'bank',
    currency: 'VND',
    openingMinor: 10 * M,
  });
  const cash = s.ledger.createAccount({
    name: 'Tiền mặt',
    kind: 'cash',
    currency: 'VND',
    openingMinor: 5 * M,
  });
  const food = s.ledger.createCategory({ name: 'Ăn uống', type: 'expense' });
  const salary = s.ledger.createCategory({ name: 'Lương', type: 'income' });
  return { ...s, bank, cash, food, salary };
}

describe('migration', () => {
  it('chạy lại an toàn và ghi phiên bản', () => {
    const db = memoryDriver();
    expect(migrate(db)).toBe(14);
    expect(migrate(db)).toBe(14);
    expect(db.all('SELECT * FROM schema_version').length).toBe(14);
  });
});

describe('luồng chính: nhập → lưu → xem → sửa → hủy → khôi phục', () => {
  it('đi hết vòng đời và số dư luôn khớp lịch sử', () => {
    const { ledger, repos, bank, food } = seed();
    const t = ledger.createTxn({
      type: 'expense',
      accountId: bank.id,
      categoryId: food.id,
      amountMinor: 2 * M,
      date: '2026-12-03',
      description: 'Ăn tối',
    });
    expect(ledger.balances().get(bank.id)).toBe(8 * M);
    expect(repos.listTxns({ from: '2026-12-01' }).map((x) => x.id)).toEqual([t.id]);
    const e = ledger.editTxn(t.id, { amountMinor: 3 * M }, t.version);
    expect(e.version).toBe(2);
    expect(ledger.balances().get(bank.id)).toBe(7 * M);
    expect(repos.auditCount(t.id)).toBe(1);
    ledger.deleteTxn(t.id, e.version);
    expect(ledger.balances().get(bank.id)).toBe(10 * M);
    expect(repos.listTxns()).toEqual([]);
    const back = ledger.restoreTxn(t.id);
    expect(back.deletedAt).toBeNull();
    expect(ledger.balances().get(bank.id)).toBe(7 * M);
  });
  it('sửa với phiên bản cũ bị từ chối (hai thiết bị cùng sửa, TXN-EC-018)', () => {
    const { ledger, bank, food } = seed();
    const t = ledger.createTxn({
      type: 'expense',
      accountId: bank.id,
      categoryId: food.id,
      amountMinor: M,
      date: '2026-12-03',
    });
    ledger.editTxn(t.id, { amountMinor: 2 * M }, t.version);
    expect(code(() => ledger.editTxn(t.id, { amountMinor: 3 * M }, t.version))).toBe(
      'version_conflict',
    );
  });
});

describe('chống ghi trùng', () => {
  it('bấm lưu / thử lại với cùng khóa chỉ tạo một giao dịch (TXN-EC-016/017)', () => {
    const { ledger, repos, bank, food } = seed();
    const input = {
      type: 'expense' as const,
      accountId: bank.id,
      categoryId: food.id,
      amountMinor: M,
      date: '2026-12-03',
      idempotencyKey: 'k1',
    };
    const a = ledger.createTxn(input);
    const b = ledger.createTxn(input);
    expect(b.id).toBe(a.id);
    expect(repos.listTxns()).toHaveLength(1);
    expect(ledger.balances().get(bank.id)).toBe(9 * M);
  });
});

describe('transfer, phí, điều chỉnh, trả nợ', () => {
  it('Transfer là một bản ghi logic, phí là Expense riêng, không tính thu/chi (TXN-BR-009/010/014)', () => {
    const { ledger, repos, bank, cash } = seed();
    const fee = ledger.createCategory({ name: 'Phí', type: 'expense' });
    ledger.createTxn(
      {
        type: 'transfer',
        fromAccountId: bank.id,
        toAccountId: cash.id,
        amountMinor: 3 * M,
        date: '2026-12-03',
      },
      { amountMinor: 10_000, categoryId: fee.id },
    );
    expect(ledger.balances().get(bank.id)).toBe(7 * M - 10_000);
    expect(ledger.balances().get(cash.id)).toBe(8 * M);
    expect(
      repos
        .listTxns()
        .map((t) => t.type)
        .sort(),
    ).toEqual(['expense', 'transfer']);
  });
  it('Transfer + phí lỗi thì hoàn tác toàn bộ (nguyên tử)', () => {
    const { ledger, repos, bank, cash } = seed();
    const fee = ledger.createCategory({ name: 'Phí', type: 'expense' });
    // phí lớn khiến tổng vượt số dư nguồn → phí bị từ chối → Transfer cũng không được ghi
    expect(
      code(() =>
        ledger.createTxn(
          {
            type: 'transfer',
            fromAccountId: bank.id,
            toAccountId: cash.id,
            amountMinor: 10 * M,
            date: '2026-12-03',
          },
          { amountMinor: 1, categoryId: fee.id },
        ),
      ),
    ).toBe('insufficient_balance');
    expect(repos.listTxns()).toHaveLength(0);
  });
  it('điều chỉnh số dư tạo bản ghi Adjustment có lý do', () => {
    const { ledger, repos, bank } = seed();
    expect(ledger.adjustBalance(bank.id, 9 * M, 'đối soát sao kê')).not.toBeNull();
    expect(ledger.balances().get(bank.id)).toBe(9 * M);
    expect(repos.listTxns()[0]).toMatchObject({
      type: 'adjustment',
      deltaMinor: -M,
      reason: 'đối soát sao kê',
    });
    expect(ledger.adjustBalance(bank.id, 9 * M, 'x')).toBeNull();
  });
  it('trả nợ: gốc giảm tiền và nợ, lãi là chi phí; về 0 thì Settled (LIA-BR-010..012)', () => {
    const { ledger, repos, bank } = seed();
    const interestCat = ledger.createCategory({ name: 'Lãi vay', type: 'expense' });
    const now = '2026-12-04T00:00:00.000Z';
    repos.insertLiability({
      id: 'l1',
      userId: 'u1',
      name: 'Vay xe',
      type: 'loan',
      outstandingMinor: 4 * M,
      currency: 'VND',
      status: 'active',
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    const l = ledger.repayDebt('l1', bank.id, M, {
      amountMinor: 50_000,
      categoryId: interestCat.id,
    });
    expect(l).toMatchObject({ outstandingMinor: 3 * M, status: 'active' });
    expect(ledger.balances().get(bank.id)).toBe(10 * M - M - 50_000);
    expect(ledger.repayDebt('l1', bank.id, 3 * M).status).toBe('settled');
    expect(code(() => ledger.repayDebt('l1', bank.id, 1))).toBe('invalid_input');
  });
});

describe('phân quyền dữ liệu theo người dùng (GBR-002)', () => {
  it('người khác không đọc hay sửa được dữ liệu của mình', () => {
    const { db, ledger, bank, food } = seed();
    const t = ledger.createTxn({
      type: 'expense',
      accountId: bank.id,
      categoryId: food.id,
      amountMinor: M,
      date: '2026-12-03',
    });
    const other = new Repos(db, 'u2');
    expect(other.listAccounts()).toEqual([]);
    expect(other.listTxns()).toEqual([]);
    expect(other.getTxn(t.id)).toBeUndefined();
    expect(code(() => other.updateTxn({ ...t, version: 2 }, 1))).toBe('version_conflict');
  });
  it('danh mục mặc định không xóa trực tiếp; danh mục cá nhân lưu trữ được (CAT-BR-006/008)', () => {
    const { repos, food } = seed();
    const now = '2026-12-04T00:00:00.000Z';
    repos.insertCategory({
      id: 'd1',
      userId: null,
      name: 'Chưa phân loại',
      type: 'expense',
      isDefault: true,
      archived: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    expect(code(() => repos.archiveCategory('d1', now))).toBe('permission_denied');
    repos.archiveCategory(food.id, now);
    expect(repos.listCategories().find((c) => c.id === food.id)?.archived).toBe(true);
  });
});

describe('định kỳ qua dịch vụ', () => {
  const rule = (over: Partial<RecurringRule>): RecurringRule => ({
    id: 'r1',
    userId: 'u1',
    name: 'Tiền nhà',
    kind: 'expense',
    amountMinor: 2 * M,
    categoryId: '',
    accountId: '',
    frequency: 'month',
    interval: 1,
    startDate: '2026-11-04',
    mode: 'auto',
    status: 'active',
    processedThrough: null,
    ...over,
  });
  it('tự ghi các lần đến hạn, chạy lại không trùng (REC-BR-003/004)', () => {
    const { recurring, repos, ledger, bank, food } = seed();
    recurring.saveRule(rule({ accountId: bank.id, categoryId: food.id }));
    const r1 = recurring.run();
    expect(r1.recorded).toHaveLength(2);
    expect(recurring.run().recorded).toHaveLength(0);
    expect(ledger.balances().get(bank.id)).toBe(6 * M);
    expect(repos.listOccurrences().map((o) => o.status)).toEqual([
      'auto_recorded',
      'auto_recorded',
    ]);
    expect(repos.listTxns()[0]?.recurringRuleId).toBe('r1');
  });
  it('chế độ hỏi: xác nhận với số tiền khác, rồi bỏ qua lần còn lại (REC-BR-010)', () => {
    const { recurring, repos, ledger, bank, food } = seed();
    recurring.saveRule(rule({ mode: 'ask', accountId: bank.id, categoryId: food.id }));
    recurring.run();
    recurring.confirm('r1', '2026-11-04', 1_500_000);
    recurring.skip('r1', '2026-12-04');
    expect(ledger.balances().get(bank.id)).toBe(10 * M - 1_500_000);
    expect(repos.listOccurrences().map((o) => o.status)).toEqual(['recorded', 'skipped']);
  });
  it('lần tự ghi lỗi do vượt số dư được giữ chờ xử lý (REC-BR-008)', () => {
    const { recurring, repos, bank, food } = seed();
    recurring.saveRule(
      rule({
        amountMinor: 20 * M,
        accountId: bank.id,
        categoryId: food.id,
        startDate: '2026-12-04',
      }),
    );
    recurring.run();
    expect(repos.listOccurrences()[0]).toMatchObject({
      status: 'pending',
      failure: 'insufficient_balance',
    });
  });
});

describe('đăng ký / đăng nhập', () => {
  const mk = () => {
    const db = memoryDriver();
    migrate(db);
    return new AuthService(db, cfg, pbkdf2Hasher(cfg.passwordHashIterations), newId, () =>
      clock().now().toISOString(),
    );
  };
  it('đăng ký, đăng nhập, sai mật khẩu và email lạ cùng một lỗi', async () => {
    const a = mk();
    const id = await a.register('Sang@Example.com', 'matkhau123');
    expect(await a.login('sang@example.com', 'matkhau123')).toBe(id);
    await expect(a.login('sang@example.com', 'sai')).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await expect(a.login('khac@example.com', 'matkhau123')).rejects.toMatchObject({
      code: 'permission_denied',
    });
  });
  it('mật khẩu yếu và email trùng bị từ chối; không lưu mật khẩu dạng rõ', async () => {
    const db = memoryDriver();
    migrate(db);
    const a = new AuthService(db, cfg, pbkdf2Hasher(1000), newId, () => '2026-12-04T00:00:00Z');
    await expect(a.register('a@b.vn', 'abc')).rejects.toBeInstanceOf(DomainError);
    await expect(a.register('a@b.vn', 'chuhoamatkhau')).rejects.toBeInstanceOf(DomainError);
    await a.register('a@b.vn', 'matkhau123');
    await expect(a.register('A@b.vn', 'matkhau123')).rejects.toBeInstanceOf(DomainError);
    const row = db.all<{ password_hash: string }>('SELECT password_hash FROM users')[0];
    expect(row?.password_hash.startsWith('pbkdf2$')).toBe(true);
    expect(row?.password_hash).not.toContain('matkhau123');
  });
  it('đổi mật khẩu cần mật khẩu hiện tại; sinh trắc theo cờ cấu hình', async () => {
    const a = mk();
    const id = await a.register('a@b.vn', 'matkhau123');
    expect(a.passwordLastChanged(id)).toBeNull();
    await expect(a.changePassword(id, 'sai', 'matkhaumoi1')).rejects.toBeInstanceOf(DomainError);
    expect(a.passwordLastChanged(id)).toBeNull();
    await a.changePassword(id, 'matkhau123', 'matkhaumoi1');
    expect(typeof a.passwordLastChanged(id)).toBe('string');
    expect(await a.login('a@b.vn', 'matkhaumoi1')).toBe(id);
    expect(await a.unlockWithBiometric(async () => true)).toBe(true);
    expect(await a.unlockWithBiometric(async () => false)).toBe(false);
  });
});

describe('sửa Transfer (TXN-EC-008/010)', () => {
  it('đổi số tiền cập nhật cả hai phía; đổi nguồn hoàn nguyên nguồn cũ', () => {
    const { ledger, bank, cash } = seed();
    const x = ledger.createAccount({
      name: 'MoMo',
      kind: 'ewallet',
      currency: 'VND',
      openingMinor: 0,
    });
    const t = ledger.createTxn({
      type: 'transfer',
      fromAccountId: bank.id,
      toAccountId: cash.id,
      amountMinor: 3 * M,
      date: '2026-12-03',
    });
    const e = ledger.editTxn(t.id, { amountMinor: 4 * M }, t.version);
    expect([ledger.balances().get(bank.id), ledger.balances().get(cash.id)]).toEqual([
      6 * M,
      9 * M,
    ]);
    ledger.editTxn(t.id, { fromAccountId: cash.id, toAccountId: x.id }, e.version);
    expect([
      ledger.balances().get(bank.id),
      ledger.balances().get(cash.id),
      ledger.balances().get(x.id),
    ]).toEqual([10 * M, 1 * M, 4 * M]);
  });
});

describe('tỷ giá nhập tay và ngày theo múi giờ người dùng', () => {
  it('nhập tỷ giá hợp lệ; từ chối tiền tệ gốc, lạ, hoặc số sai', () => {
    const { ledger, repos } = setup();
    ledger.setManualRate('USD', '25380.5');
    expect(repos.listRates()).toEqual([
      { from: 'USD', to: 'VND', rate: '25380.5', asOf: '2026-12-04', source: 'manual' },
    ]);
    for (const [c, r] of [
      ['VND', '1'],
      ['XYZ', '1'],
      ['USD', '0'],
      ['USD', '-5'],
      ['USD', '25,380'],
      ['USD', ''],
    ] as const)
      expect(code(() => ledger.setManualRate(c, r))).toBe('invalid_input');
  });
  it('dùng ngày địa phương của thiết bị khi có: 00:30 ngày 05 (UTC+7) vẫn ghi được ngày 05', () => {
    const { repos } = setup();
    const clk = { now: () => new Date('2026-12-04T17:30:00.000Z'), today: () => '2026-12-05' };
    const ledger = new LedgerService(repos, cfg, clk, newId);
    const a = ledger.createAccount({
      name: 'Ví',
      kind: 'cash',
      currency: 'VND',
      openingMinor: 1000,
    });
    const c = ledger.createCategory({ name: 'Ăn', type: 'expense' });
    expect(() =>
      ledger.createTxn({
        type: 'expense',
        accountId: a.id,
        categoryId: c.id,
        amountMinor: 100,
        date: '2026-12-05',
      }),
    ).not.toThrow();
  });
});

describe('đặt lại mật khẩu cục bộ (AUTH-05/04/06)', () => {
  const mk = () => {
    const db = memoryDriver();
    migrate(db);
    const clk = clock();
    const a = new AuthService(db, cfg, pbkdf2Hasher(1000), newId, () => clk.now().toISOString());
    return { a, clk, db };
  };
  it('mã đúng đặt được mật khẩu mới; mật khẩu cũ hết hiệu lực; mã chỉ dùng một lần', async () => {
    const { a } = mk();
    const id = await a.register('s@x.vn', 'matkhau123');
    const { code } = await a.requestPasswordReset('S@x.vn');
    expect(code).toHaveLength(cfg.passwordReset.codeLength);
    expect(await a.confirmPasswordReset('s@x.vn', code, 'matkhaumoi9')).toBe(id);
    expect(await a.login('s@x.vn', 'matkhaumoi9')).toBe(id);
    await expect(a.login('s@x.vn', 'matkhau123')).rejects.toMatchObject({
      code: 'permission_denied',
    });
    await expect(a.confirmPasswordReset('s@x.vn', code, 'matkhaukhac1')).rejects.toThrow(
      'code_invalid',
    );
  });
  it('email lạ vẫn nhận kết quả giống nhau nhưng không xác minh được', async () => {
    const { a } = mk();
    const r = await a.requestPasswordReset('la@x.vn');
    expect(r.code).toHaveLength(cfg.passwordReset.codeLength);
    await expect(a.confirmPasswordReset('la@x.vn', r.code, 'matkhaumoi9')).rejects.toThrow(
      'code_invalid',
    );
  });
  it('mã hết hạn bị từ chối; gửi lại quá sớm bị chặn; nhập sai quá số lần thì khóa mã', async () => {
    const { a, clk } = mk();
    await a.register('s@x.vn', 'matkhau123');
    const { code } = await a.requestPasswordReset('s@x.vn');
    // gửi lại quá sớm: im lặng, kết quả cùng dạng với email lạ (không lộ tài khoản) và không sinh mã mới
    expect((await a.requestPasswordReset('s@x.vn')).code).toBe('');
    for (let i = 0; i < cfg.passwordReset.maxAttempts; i++)
      await expect(a.confirmPasswordReset('s@x.vn', '000000x', 'matkhaumoi9')).rejects.toThrow(
        'code_invalid',
      );
    await expect(a.confirmPasswordReset('s@x.vn', code, 'matkhaumoi9')).rejects.toThrow('too_many');
    clk.set('2026-12-04T03:11:00.000Z'); // quá 10 phút kể từ 03:00
    await expect(a.confirmPasswordReset('s@x.vn', code, 'matkhaumoi9')).rejects.toThrow(
      'code_expired',
    );
    const again = await a.requestPasswordReset('s@x.vn'); // gửi lại được sau khi quá thời gian chờ
    expect(await a.confirmPasswordReset('s@x.vn', again.code, 'matkhaumoi9')).toBeTruthy();
  });
  it('mật khẩu mới yếu bị từ chối mà không đốt mã', async () => {
    const { a } = mk();
    await a.register('s@x.vn', 'matkhau123');
    const { code } = await a.requestPasswordReset('s@x.vn');
    await expect(a.confirmPasswordReset('s@x.vn', code, 'abc')).rejects.toThrow('weak_password');
    expect(await a.confirmPasswordReset('s@x.vn', code, 'matkhaumoi9')).toBeTruthy();
  });
});

describe('khóa đăng nhập tạm và lịch sử mật khẩu (AUTH-10, AUTH-BR-004/006)', () => {
  const mk = () => {
    const db = memoryDriver();
    migrate(db);
    const clk = clock();
    const a = new AuthService(db, cfg, pbkdf2Hasher(1000), newId, () => clk.now().toISOString());
    return { a, clk, db };
  };
  const fail = async (a: AuthService, e = 's@x.vn'): Promise<LoginRejected> => {
    try {
      await a.login(e, 'sai-mat-khau1');
    } catch (x) {
      return x as LoginRejected;
    }
    throw new Error('đăng nhập lẽ ra phải bị từ chối');
  };
  it('báo còn bao nhiêu lần thử, rồi khóa tạm đúng số phút cấu hình', async () => {
    const { a, clk } = mk();
    await a.register('s@x.vn', 'matkhau123');
    const max = cfg.login.maxFailedAttempts;
    for (let i = 1; i < max; i++)
      expect(await fail(a)).toMatchObject({ remainingAttempts: max - i, lockedUntil: undefined });
    const locked = await fail(a);
    expect(locked.remainingAttempts).toBe(0);
    expect(locked.lockedUntil).toBeTruthy();
    // đang khóa: mật khẩu đúng cũng bị từ chối
    await expect(a.login('s@x.vn', 'matkhau123')).rejects.toMatchObject({
      lockedUntil: locked.lockedUntil,
    });
    clk.set(new Date(Date.parse(locked.lockedUntil as string) + 1000).toISOString());
    expect(await a.login('s@x.vn', 'matkhau123')).toBeTruthy(); // hết khóa thì vào lại được
  });
  it('đăng nhập đúng xóa bộ đếm; email lạ cũng bị đếm và khóa giống hệt (không lộ tài khoản)', async () => {
    const { a } = mk();
    await a.register('s@x.vn', 'matkhau123');
    await fail(a);
    await a.login('s@x.vn', 'matkhau123');
    expect(await fail(a)).toMatchObject({ remainingAttempts: cfg.login.maxFailedAttempts - 1 });
    for (let i = 1; i < cfg.login.maxFailedAttempts; i++) await fail(a, 'la@x.vn');
    expect((await fail(a, 'la@x.vn')).lockedUntil).toBeTruthy(); // lần sai thứ N: khóa, giống tài khoản thật
  });
  it('đặt lại mật khẩu gỡ khóa tạm', async () => {
    const { a, clk } = mk();
    await a.register('s@x.vn', 'matkhau123');
    for (let i = 0; i < cfg.login.maxFailedAttempts; i++) await fail(a);
    clk.set('2026-12-04T03:00:30.000Z');
    const { code } = await a.requestPasswordReset('s@x.vn');
    await a.confirmPasswordReset('s@x.vn', code, 'matkhaumoi9');
    expect(await a.login('s@x.vn', 'matkhaumoi9')).toBeTruthy();
  });
  it('verifyPasswordResetCode: mã đúng không đốt mã, mã sai tính số lần', async () => {
    const { a } = mk();
    await a.register('s@x.vn', 'matkhau123');
    const { code } = await a.requestPasswordReset('s@x.vn');
    await expect(a.verifyPasswordResetCode('s@x.vn', '999999')).rejects.toThrow('code_invalid');
    await a.verifyPasswordResetCode('s@x.vn', code);
    expect(await a.confirmPasswordReset('s@x.vn', code, 'matkhaumoi9')).toBeTruthy();
  });
  it('mật khẩu mới phải khác mật khẩu hiện tại và các mật khẩu gần đây', async () => {
    const { a } = mk();
    const id = await a.register('s@x.vn', 'matkhau123');
    await expect(a.changePassword(id, 'matkhau123', 'matkhau123')).rejects.toThrow(
      'password_recent',
    );
    await a.changePassword(id, 'matkhau123', 'matkhau456');
    await expect(a.changePassword(id, 'matkhau456', 'matkhau123')).rejects.toThrow(
      'password_recent',
    );
    const { code } = await a.requestPasswordReset('s@x.vn');
    await expect(a.confirmPasswordReset('s@x.vn', code, 'matkhau456')).rejects.toThrow(
      'password_recent',
    );
    expect(await a.confirmPasswordReset('s@x.vn', code, 'matkhau789')).toBe(id); // mã không bị đốt khi mật khẩu bị từ chối
  });

  it('mã cũ chưa dùng không dùng lại được sau khi đã đặt lại bằng mã mới', async () => {
    const { a, clk } = mk();
    await a.register('s@x.vn', 'matkhau123');
    const old = await a.requestPasswordReset('s@x.vn');
    clk.set(new Date(clk.now().getTime() + 120_000).toISOString());
    const fresh = await a.requestPasswordReset('s@x.vn');
    // mã cũ bị thay thế ngay khi có mã mới
    await expect(a.verifyPasswordResetCode('s@x.vn', old.code)).rejects.toThrow('code_invalid');
    await a.confirmPasswordReset('s@x.vn', fresh.code, 'matkhaumoi9');
    await expect(a.confirmPasswordReset('s@x.vn', old.code, 'matkhaumoi8')).rejects.toThrow(
      'code_invalid',
    );
    await expect(a.confirmPasswordReset('s@x.vn', fresh.code, 'matkhaumoi8')).rejects.toThrow(
      'code_invalid',
    );
  });
  it('đổi mật khẩu / xóa tài khoản / mở khóa: nhập sai nhiều lần thì khóa tạm cùng bộ đếm với đăng nhập', async () => {
    const { a } = mk();
    const id = await a.register('s@x.vn', 'matkhau123');
    const max = cfg.login.maxFailedAttempts;
    for (let i = 1; i < max; i++)
      await expect(a.verifyPassword(id, 'sai-mat-khau1')).rejects.toBeInstanceOf(LoginRejected);
    await expect(a.changePassword(id, 'sai-mat-khau1', 'matkhaumoi1')).rejects.toMatchObject({
      lockedUntil: expect.any(String),
    });
    // đang khóa: mật khẩu đúng cũng bị từ chối ở mọi thao tác, kể cả đăng nhập
    await expect(a.deleteAccount(id, 'matkhau123')).rejects.toBeInstanceOf(LoginRejected);
    await expect(a.login('s@x.vn', 'matkhau123')).rejects.toBeInstanceOf(LoginRejected);
  });
  it('xác minh mật khẩu đúng xóa bộ đếm sai', async () => {
    const { a } = mk();
    const id = await a.register('s@x.vn', 'matkhau123');
    await expect(a.verifyPassword(id, 'sai-mat-khau1')).rejects.toBeInstanceOf(LoginRejected);
    await a.verifyPassword(id, 'matkhau123');
    expect(await fail(a)).toMatchObject({ remainingAttempts: cfg.login.maxFailedAttempts - 1 });
  });
});
