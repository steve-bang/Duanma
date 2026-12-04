/**
 * Mục đích: xuất toàn bộ dữ liệu của người dùng (JSON) — quyền của chủ dữ liệu, không kèm mật khẩu/băm.
 * Quy tắc liên quan: GBR (thu thập tối thiểu, dữ liệu thuộc người dùng), canvas 14.3 Dữ liệu.
 * Phụ thuộc: ./repos.
 */
import type { Repos } from './repos';

export const EXPORT_SCHEMA_VERSION = 1;

/**
 * Gom dữ liệu của người dùng hiện tại, gồm cả bản ghi đã xóa mềm (đánh dấu deletedAt) để sao lưu đầy đủ.
 * @param nowIso thời điểm xuất
 * @returns đối tượng thuần JSON; không chứa thông tin đăng nhập
 */
export function exportUserData(repos: Repos, nowIso: string): Record<string, unknown> {
  return {
    schema: EXPORT_SCHEMA_VERSION,
    exportedAt: nowIso,
    accounts: repos.listAccounts(),
    categories: repos.listCategories(),
    transactions: repos.listTxns({}, true),
    budgets: repos.listBudgets(),
    goals: repos.listGoals(),
    goalContributions: repos.listContributions(true),
    assets: repos.listAssets(),
    assetValuations: repos.listAssetValuations(undefined, true),
    liabilities: repos.listLiabilities(),
    liabilityChanges: repos.listLiabilityChanges(undefined, true),
    recurringRules: repos.listRules(),
    recurringOccurrences: repos.listOccurrences(),
    fxRates: repos.listRates(),
  };
}
