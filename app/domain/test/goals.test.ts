import { describe, expect, it } from 'vitest';
import {
  contribute,
  goalProgress,
  projectCompletion,
  reachedMilestones,
  validateGoal,
  type Contribution,
  type Goal,
} from '../src';
import { cfg, TODAY } from './fixtures';

const M = 1_000_000;
const goal = (over: Partial<Goal> = {}): Goal => ({
  id: 'g',
  name: 'Mua xe',
  targetMinor: 100 * M,
  currentMinor: 40 * M,
  status: 'active',
  milestonesPct: [25, 50, 75],
  ...over,
});

describe('mục tiêu', () => {
  it('tiến độ tối đa 100% nhưng báo phần vượt (GOAL-BR-006)', () => {
    expect(goalProgress(goal()).pct).toBe(40);
    expect(goalProgress(goal({ currentMinor: 120 * M }))).toMatchObject({
      pct: 100,
      overMinor: 20 * M,
      reached: true,
    });
  });
  it('đóng góp đạt Target → Completed; lưu trữ thì từ chối (GOAL-BR-010)', () => {
    expect(contribute(goal(), 10 * M).status).toBe('active');
    expect(contribute(goal(), 60 * M)).toMatchObject({
      status: 'completed',
      currentMinor: 100 * M,
    });
    expect(() => contribute(goal({ status: 'archived' }), 1)).toThrow();
    expect(() => contribute(goal(), 0)).toThrow();
  });
  it('mốc phần trăm chỉ là điểm đánh dấu', () => {
    expect(reachedMilestones(goal())).toEqual([25]);
  });
  it('kiểm tra: Target > 0, Current >= 0, có tên', () => {
    expect(() => validateGoal({ name: 'x', targetMinor: 0, currentMinor: 0 })).toThrow();
    expect(() => validateGoal({ name: 'x', targetMinor: 1, currentMinor: -1 })).toThrow();
    expect(() => validateGoal({ name: ' ', targetMinor: 1, currentMinor: 0 })).toThrow();
  });
  it('ước tính từ tốc độ 3 tháng gần nhất, nêu giả định; không đoán khi tốc độ 0 (GOAL-BR-016)', () => {
    const cs: Contribution[] = [
      { goalId: 'g', date: '2026-10-05', amountMinor: 6 * M },
      { goalId: 'g', date: '2026-11-05', amountMinor: 6 * M },
      { goalId: 'g', date: '2026-12-01', amountMinor: 6 * M },
      { goalId: 'g', date: '2026-08-01', amountMinor: 99 * M }, // ngoài cửa sổ
    ];
    const p = projectCompletion(goal({ targetDate: '2027-12-31' }), cs, TODAY, cfg);
    expect(p.assumption).toEqual({ months: 3, ratePerMonthMinor: 6 * M });
    expect(p.date).toBe('2027-10-01'); // còn 60tr / 6tr = 10 tháng, từ 12/2026
    expect(p.onTrack).toBe(true);
    expect(projectCompletion(goal(), [], TODAY, cfg)).toMatchObject({ date: null, onTrack: null });
  });
});
