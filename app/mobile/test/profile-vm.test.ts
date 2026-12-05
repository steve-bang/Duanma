import { describe, expect, it } from 'vitest';
import { profileCard } from '../src/logic/profileVm';

describe('thẻ hồ sơ (SET-01)', () => {
  it('có tên hiển thị: dùng tên, chữ cái đầu viết hoa', () => {
    expect(profileCard({ email: 'sang@example.vn', displayName: ' Phạm Thanh Sang ' })).toEqual({ initial: 'P', name: 'Phạm Thanh Sang', email: 'sang@example.vn' });
    expect(profileCard({ email: 'a@b.vn', displayName: 'đức' }).initial).toBe('Đ');
  });
  it('chưa có tên: lấy phần trước @ của email, không bịa tên', () => {
    expect(profileCard({ email: 'sang@example.vn' })).toEqual({ initial: 'S', name: 'sang', email: 'sang@example.vn' });
  });
  it('không có hồ sơ: rỗng, chữ cái đầu dự phòng', () => {
    expect(profileCard(undefined)).toEqual({ initial: '?', name: '', email: '' });
  });
});
