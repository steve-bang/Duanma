import { describe, expect, it } from 'vitest';
import { cfg, setup } from '../../data/test/helpers';
import {
  buildCsv, buildReportHtml, countsTowardQuota, csvCell, exportQuota, exportRows, plainAmount, reportFileName,
} from '../src/logic/reportExport';

describe('xuất báo cáo (REP-07)', () => {
  it('số tiền thuần theo số chữ số thập phân', () => {
    expect(plainAmount(-45_000, 0)).toBe('-45000');
    expect(plainAmount(1250, 2)).toBe('12.50');
    expect(plainAmount(5, 2)).toBe('0.05');
    expect(plainAmount(0, 0)).toBe('0');
  });
  it('ô CSV: thoát dấu phẩy/nháy và chặn công thức bảng tính', () => {
    expect(csvCell('Ăn trưa, cà phê')).toBe('"Ăn trưa, cà phê"');
    expect(csvCell('nói "hi"')).toBe('"nói ""hi"""');
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('@cmd')).toBe("'@cmd");
    expect(csvCell('-cmd')).toBe("'-cmd");
    expect(csvCell('-45000')).toBe('-45000'); // số âm hợp lệ giữ nguyên
  });
  it('hạn mức: Free dùng hết thì chặn; null = không giới hạn', () => {
    expect(exportQuota(3, 2).allowed).toBe(true);
    expect(exportQuota(3, 3).allowed).toBe(false);
    expect(exportQuota(null, 999).allowed).toBe(true);
  });
  it('tên file chỉ gồm ký tự an toàn', () => {
    expect(reportFileName({ start: '2026-12-01', end: '2026-12-31' }, 'csv')).toBe('pfm-report-2026-12-01_2026-12-31.csv');
  });
  it('HTML thoát ký tự đặc biệt', () => {
    const h = buildReportHtml('<b>x</b>', 'a & b', ['H'], [{ cells: ['<script>'] }]);
    expect(h).not.toContain('<script>');
    expect(h).toContain('&lt;script&gt;');
  });
  it('dòng xuất: chỉ thu/chi/hoàn tiền trong kỳ, chi âm, hoàn tiền dương theo danh mục gốc, theo tài khoản', () => {
    const s = setup();
    const L = s.ledger;
    const bank = L.createAccount({ name: 'Bank', kind: 'bank', currency: 'VND', openingMinor: 0 });
    const cash = L.createAccount({ name: 'Cash', kind: 'cash', currency: 'VND', openingMinor: 0 });
    const food = L.createCategory({ name: 'Ăn', type: 'expense' });
    const sal = L.createCategory({ name: 'Lương', type: 'income' });
    L.createTxn({ type: 'income', accountId: bank.id, categoryId: sal.id, amountMinor: 1_000_000, date: '2026-12-01' });
    const e = L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 200_000, date: '2026-12-02', description: 'Trưa, "cơm"' });
    L.createTxn({ type: 'refund', accountId: bank.id, amountMinor: 50_000, refundOfId: e.id, date: '2026-12-03' });
    L.createTxn({ type: 'transfer', fromAccountId: bank.id, toAccountId: cash.id, amountMinor: 10_000, date: '2026-12-03' });
    L.createTxn({ type: 'expense', accountId: bank.id, categoryId: food.id, amountMinor: 1, date: '2026-11-30' });
    const rows = exportRows(s.repos.listTxns(), s.repos.listAccounts(), s.repos.listCategories(), { start: '2026-12-01', end: '2026-12-31' }, undefined, '—');
    expect(rows.map((r) => [r.type, r.amountMinor, r.category])).toEqual([
      ['income', 1_000_000, 'Lương'],
      ['expense', -200_000, 'Ăn'],
      ['refund', 50_000, 'Ăn'],
    ]);
    const csv = buildCsv(['Ngày', 'Loại', 'Danh mục', 'Tài khoản', 'Ghi chú', 'Số tiền', 'Tiền tệ'], rows, (t) => t, cfg);
    expect(csv.split('\n')).toHaveLength(4);
    expect(csv).toContain('"Trưa, ""cơm"""');
    expect(exportRows(s.repos.listTxns(), s.repos.listAccounts(), s.repos.listCategories(), { start: '2026-12-01', end: '2026-12-31' }, cash.id, '—')).toEqual([]);
  });
});

describe('lượt xuất không bị trừ khi hủy chia sẻ', () => {
  it('chỉ bỏ qua khi người dùng đóng bảng chia sẻ', () => {
    expect(countsTowardQuota('sharedAction')).toBe(true);
    expect(countsTowardQuota(undefined)).toBe(true);
    expect(countsTowardQuota('dismissedAction')).toBe(false);
  });
});
