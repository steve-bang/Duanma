/** Mục đích: nhóm màn xác thực (đăng nhập, đăng ký, mở khóa). */
import { Stack } from 'expo-router';
export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
