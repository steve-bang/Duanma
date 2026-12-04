import { describe, expect, it } from 'vitest';
import { defaultConfig, type AppConfig } from '@pfm/config';
import type { RecurringRule } from '@pfm/domain';
import { planColumns, planUsage } from '../src/logic/premiumVm';

const withFlag = (premiumMock: boolean): AppConfig => ({
  ...defaultConfig,
  featureFlags: { ...defaultConfig.featureFlags, premiumMock },
});
const rule = (status: RecurringRule['status']) => ({ status }) as RecurringRule;

describe('gói', () => {
  it('đánh dấu gói hiện tại theo cờ cấu hình, giới hạn đọc từ cấu hình', () => {
    const free = planColumns(withFlag(false));
    expect(free.find((c) => c.current)!.id).toBe('free');
    expect(free.map((c) => c.id)).toEqual(['free', 'premium']);
    expect(planColumns(withFlag(true)).find((c) => c.current)!.id).toBe('premium');
  });
  it('mức dùng chỉ tính quy tắc hoạt động và báo chạm giới hạn', () => {
    const rules = [rule('active'), rule('active'), rule('paused'), rule('ended'), rule('active'), rule('active'), rule('active')];
    expect(planUsage(withFlag(false), rules)).toEqual({ rulesUsed: 5, rulesMax: 5, rulesAtLimit: true });
    expect(planUsage(withFlag(true), rules).rulesAtLimit).toBe(false);
  });
});
