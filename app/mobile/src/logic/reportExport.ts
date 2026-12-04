/**
 * Mục đích: dựng nội dung xuất báo cáo (CSV, HTML cho PDF), tên file và hạn mức xuất theo gói — logic thuần.
 * Quy tắc liên quan: REP-BR-013 (xuất theo kỳ và tài khoản; Free tối đa N lần mỗi tháng, N lấy từ cấu hình), REP-BR-004/009 (hoàn tiền là số dương trừ vào chi).
 * Phụ thuộc: @pfm/domain, @pfm/config, ./format.
 */
import type { AppConfig } from '@pfm/config';
import { categoryOf, type Account, type Category, type ISODate, type Txn } from '@pfm/domain';
import { scopeToAccount } from './periodReport';

export type ExportFormat = 'csv' | 'pdf';

export interface ExportRow {
  date: ISODate;
  /** 'expense' | 'income' | 'refund' — nhãn do giao diện dịch. */
  type: 'expense' | 'income' | 'refund';
  category: string;
  account: string;
  note: string;
  /** Có dấu: chi âm, thu và hoàn tiền dương; đơn vị nhỏ nhất của tiền tệ tài khoản. */
  amountMinor: number;
  currency: string;
}

/** Các giao dịch thu/chi/hoàn tiền trong khoảng ngày và phạm vi tài khoản, cũ → mới. */
export function exportRows(
  txns: Txn[],
  accounts: Account[],
  categories: Category[],
  range: { start: ISODate; end: ISODate },
  accountId: string | undefined,
  noCategory: string,
): ExportRow[] {
  const acc = new Map(accounts.map((a) => [a.id, a]));
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  return scopeToAccount(txns, accountId)
    .filter(
      (t): t is Extract<Txn, { type: 'expense' | 'income' | 'refund' }> =>
        !t.deletedAt &&
        t.date >= range.start &&
        t.date <= range.end &&
        (t.type === 'expense' || t.type === 'income' || t.type === 'refund'),
    )
    .sort((a, b) => (a.date === b.date ? a.createdAt.localeCompare(b.createdAt) : a.date.localeCompare(b.date)))
    .map((t) => {
      const catId = t.type === 'income' ? t.categoryId : categoryOf(t, txns);
      return {
        date: t.date,
        type: t.type,
        category: catId ? (cat.get(catId) ?? noCategory) : noCategory,
        account: acc.get(t.accountId)?.name ?? '',
        note: t.description ?? '',
        amountMinor: t.type === 'expense' ? -t.amountMinor : t.amountMinor,
        currency: acc.get(t.accountId)?.currency ?? '',
      };
    });
}

/** Số tiền thuần (không ngăn nghìn) theo số chữ số thập phân của tiền tệ, ví dụ -45000 hoặc 12.50. */
export function plainAmount(minor: number, exponent: number): string {
  const neg = minor < 0;
  const abs = String(Math.abs(minor)).padStart(exponent + 1, '0');
  const int = abs.slice(0, abs.length - exponent);
  const frac = exponent > 0 ? `.${abs.slice(abs.length - exponent)}` : '';
  return `${neg ? '-' : ''}${int}${frac}`;
}

/** Ô CSV: bọc nháy khi có dấu phẩy, nháy kép hoặc xuống dòng; và chặn công thức bảng tính (=, +, -, @ ở đầu chữ). */
export function csvCell(v: string): string {
  const guarded = /^[=+@\t\r]/.test(v) || /^-(?!\d)/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

export function buildCsv(headers: string[], rows: ExportRow[], typeLabel: (t: ExportRow['type']) => string, cfg: AppConfig): string {
  const exp = (cur: string) => cfg.currencies.find((c) => c.code === cur)?.exponent ?? 0;
  const lines = [headers.map(csvCell).join(',')];
  for (const r of rows)
    lines.push(
      [r.date, typeLabel(r.type), r.category, r.account, r.note, plainAmount(r.amountMinor, exp(r.currency)), r.currency]
        .map(csvCell)
        .join(','),
    );
  return lines.join('\n');
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** HTML đơn giản cho PDF: tiêu đề, dòng tóm tắt và bảng giao dịch (mọi giá trị được thoát ký tự HTML). */
export function buildReportHtml(
  title: string,
  subtitle: string,
  headers: string[],
  rows: { cells: string[] }[],
): string {
  const th = headers.map((h) => `<th style="text-align:left;border-bottom:1px solid #999;padding:4px">${esc(h)}</th>`).join('');
  const tr = rows
    .map((r) => `<tr>${r.cells.map((c) => `<td style="padding:4px;border-bottom:1px solid #ddd">${esc(c)}</td>`).join('')}</tr>`)
    .join('');
  return `<html><head><meta charset="utf-8"/></head><body style="font-family:sans-serif;font-size:12px"><h1 style="font-size:18px">${esc(title)}</h1><p>${esc(subtitle)}</p><table style="border-collapse:collapse;width:100%"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></body></html>`;
}

/** Tên file: `pfm-report-<từ>_<đến>.csv|pdf` (chỉ chữ, số, gạch). */
export function reportFileName(range: { start: ISODate; end: ISODate }, format: ExportFormat): string {
  return `pfm-report-${range.start}_${range.end}.${format}`;
}

export interface ExportQuota {
  /** null = không giới hạn. */
  limit: number | null;
  used: number;
  allowed: boolean;
}
/** Hạn mức xuất trong tháng: còn được xuất khi chưa dùng hết (REP-BR-013). */
export function exportQuota(limit: number | null, used: number): ExportQuota {
  return { limit, used, allowed: limit === null || used < limit };
}

/**
 * Một lần xuất có tính vào hạn mức không: người dùng đóng bảng chia sẻ mà không gửi đi (`dismissedAction`) thì không bị trừ lượt.
 * @param action kết quả `action` của `Share.share` (không có với PDF: coi như đã xuất)
 */
export function countsTowardQuota(action: string | undefined): boolean {
  return action !== 'dismissedAction';
}
