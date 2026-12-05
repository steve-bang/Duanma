/**
 * Mục đích: dựng thẻ hồ sơ (ô chữ cái đầu, tên, email) cho màn Cài đặt (SET-01) — logic thuần.
 * Quy tắc: tên hiển thị người dùng nhập khi đăng ký (D-74); chưa có thì dùng phần trước "@" của email, không bịa tên.
 */
export interface ProfileCard {
  initial: string;
  name: string;
  email: string;
}

export function profileCard(p: { email: string; displayName?: string } | undefined): ProfileCard {
  const email = p?.email ?? '';
  const name = p?.displayName?.trim() || email.split('@')[0] || '';
  return { initial: Array.from(name)[0]?.toUpperCase() ?? '?', name, email };
}
