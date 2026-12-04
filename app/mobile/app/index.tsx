/** Mục đích: điểm vào; Gate trong _layout chuyển tới màn đúng theo phiên. */
import { Redirect } from 'expo-router';
export default function Index() {
  return <Redirect href="/(tabs)/home" />;
}
