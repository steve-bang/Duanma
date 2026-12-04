/**
 * Mục đích: hook đếm ngược theo giây đến một mốc thời gian (hạn mã, giờ mở khóa, chờ gửi lại).
 * Phụ thuộc: react, logic/resetFlow.
 */
import { useEffect, useState } from 'react';
import { remainingSeconds } from '@/logic/resetFlow';

/** Số giây còn lại đến `untilIso`; tự cập nhật mỗi giây và dừng khi về 0. */
export function useCountdown(untilIso: string | undefined): number {
  const [left, setLeft] = useState(() => remainingSeconds(untilIso, Date.now()));
  useEffect(() => {
    setLeft(remainingSeconds(untilIso, Date.now()));
    if (!untilIso) return;
    const id = setInterval(() => {
      const n = remainingSeconds(untilIso, Date.now());
      setLeft(n);
      if (n === 0) clearInterval(id);
    }, 1000);
    return () => clearInterval(id);
  }, [untilIso]);
  return left;
}
