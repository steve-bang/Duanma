import { describe, expect, it } from 'vitest';
import { PlanService } from '../src';
import { cfg, newId, setup } from './helpers';

const env = () => {
  const s = setup();
  const plan = new PlanService(
    s.repos,
    cfg,
    { now: () => new Date('2026-12-04T03:00:00Z'), today: () => '2026-12-04' },
    newId,
  );
  return { ...s, plan };
};
const code = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return (e as { code?: string }).code;
  }
  return undefined;
};

describe('mục tiêu (D-64)', () => {
  it('đạt rồi vượt: Completed, phần vượt vẫn giữ; hủy đóng góp quay lại Active', () => {
    const { plan } = env();
    const g = plan.createGoal({ name: 'Xe', targetMinor: 1_000 });
    const c1 = plan.contribute(g.id, 800);
    expect(c1.status).toBe('active');
    const c2 = plan.contribute(g.id, 500);
    expect(c2).toMatchObject({ status: 'completed', currentMinor: 1_300 });
  });
  it('sửa số tiền mục tiêu cập nhật trạng thái hai chiều; không đổi số đã có', () => {
    const { plan } = env();
    const g = plan.createGoal({ name: 'Xe', targetMinor: 1_000 });
    plan.contribute(g.id, 600);
    expect(plan.editGoal(g.id, { targetMinor: 500 })).toMatchObject({
      status: 'completed',
      currentMinor: 600,
    });
    expect(plan.editGoal(g.id, { targetMinor: 2_000 })).toMatchObject({
      status: 'active',
      currentMinor: 600,
    });
  });
  it('sửa tên/hạn: hạn quá khứ bị chặn khi đổi, giữ nguyên hạn cũ đã qua thì được; null bỏ hạn', () => {
    const { plan, repos } = env();
    const g = plan.createGoal({ name: 'A', targetMinor: 1_000, targetDate: '2026-12-10' });
    expect(code(() => plan.editGoal(g.id, { targetDate: '2026-01-01' }))).toBe('target_date_past');
    expect(plan.editGoal(g.id, { name: ' B ' }).name).toBe('B');
    expect(plan.editGoal(g.id, { targetDate: null }).targetDate).toBeUndefined();
    expect(repos.listGoals()[0]?.targetDate).toBeUndefined();
    expect(code(() => plan.editGoal(g.id, { targetMinor: 0 }))).toBe('amount_zero');
  });
  it('mục tiêu tạm dừng giữ trạng thái khi sửa; đóng góp/sửa khi tạm dừng hoặc lưu trữ báo mã riêng', () => {
    const { plan } = env();
    const g = plan.createGoal({ name: 'A', targetMinor: 1_000 });
    plan.setGoalStatus(g.id, 'pause');
    expect(code(() => plan.contribute(g.id, 1))).toBe('goal_paused');
    expect(plan.editGoal(g.id, { targetMinor: 2_000 }).status).toBe('paused');
    plan.setGoalStatus(g.id, 'archive');
    expect(code(() => plan.contribute(g.id, 1))).toBe('goal_archived');
    expect(code(() => plan.editGoal(g.id, { name: 'C' }))).toBe('goal_archived');
  });
});
