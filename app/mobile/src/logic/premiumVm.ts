/**
 * Mục đích: dựng bảng so sánh gói và mức sử dụng hiện tại từ cấu hình — logic thuần.
 * Quy tắc liên quan: REC-BR-009 (giới hạn quy tắc định kỳ), FAM-BR-011 (giới hạn thành viên), GBR (không hard-code giới hạn).
 * Phụ thuộc: @pfm/config, @pfm/domain.
 * Giả định (DEVIATIONS): chưa nối thanh toán thật; gói hiện tại do cờ cấu hình `premiumMock` quyết định.
 */
import { currentPlan, type AppConfig, type PlanId, type PlanLimits } from '@pfm/config';
import type { RecurringRule } from '@pfm/domain';

export interface PlanColumn {
  id: PlanId;
  limits: PlanLimits;
  current: boolean;
}
export interface PlanUsage {
  rulesUsed: number;
  rulesMax: number;
  /** Đã chạm giới hạn: chặn tạo thêm quy tắc mới (không xóa dữ liệu cũ). */
  rulesAtLimit: boolean;
}

/** Các cột gói theo thứ tự khai báo trong cấu hình; đánh dấu gói đang dùng. */
export function planColumns(cfg: AppConfig): PlanColumn[] {
  const cur = currentPlan(cfg);
  return (Object.keys(cfg.plans) as PlanId[]).map((id) => ({
    id,
    limits: cfg.plans[id],
    current: id === cur,
  }));
}

/** Mức dùng quy tắc định kỳ so với giới hạn của gói hiện tại (chỉ tính quy tắc đang hoạt động). */
export function planUsage(cfg: AppConfig, rules: RecurringRule[]): PlanUsage {
  const max = cfg.plans[currentPlan(cfg)].maxRecurringRules;
  const used = rules.filter((r) => r.status === 'active').length;
  return { rulesUsed: used, rulesMax: max, rulesAtLimit: used >= max };
}
