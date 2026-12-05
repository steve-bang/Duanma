/**
 * Mục đích: biểu đồ đường số dư — thực tế (nét liền) rồi dự báo (nét đứt, có vùng tô), đánh dấu hôm nay.
 * Truy cập: cả biểu đồ là một phần tử có nhãn tóm tắt; nét liền/đứt (không chỉ màu) phân biệt thực tế và dự báo.
 * Phụ thuộc: react-native-svg, logic/chart.lineLayout.
 */
import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { lineLayout } from '@/logic/chart';
import { T } from '@/components/ui';
import { useTheme } from '@/theme';

export function LineChart({
  actual,
  forecast,
  summary,
  todayLabel,
  edgeLabels,
  height = 150,
  fillActual = false,
}: {
  actual: number[];
  forecast: number[];
  summary: string;
  todayLabel: string;
  /** Nhãn trục ngang: đầu, giữa, cuối. */
  edgeLabels: [string, string, string];
  height?: number;
  /** Tô vùng dưới đường thực tế (dùng khi không có dự báo, ví dụ lịch sử tài sản ròng). */
  fillActual?: boolean;
}) {
  const th = useTheme();
  const [w, setW] = useState(300);
  const g = lineLayout(actual, forecast, w, height, 8, fillActual);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary} onLayout={(e) => setW(Math.max(100, e.nativeEvent.layout.width))}>
      <Svg width={w} height={height}>
        {g.zeroY !== null && <Line x1={0} x2={w} y1={g.zeroY} y2={g.zeroY} stroke={th.c.hairline} strokeWidth={1} />}
        {g.area ? <Path d={g.area} fill={th.c.primary} fillOpacity={0.1} /> : null}
        {g.actual ? <Path d={g.actual} stroke={th.c.primary} strokeWidth={2} fill="none" strokeLinejoin="round" /> : null}
        {g.forecast ? <Path d={g.forecast} stroke={th.c.primary} strokeWidth={2} strokeDasharray="6 4" fill="none" strokeLinejoin="round" /> : null}
        {g.today && (
          <>
            <Line x1={g.today.x} x2={g.today.x} y1={0} y2={height} stroke={th.c.inkTertiary} strokeWidth={1} strokeDasharray="3 3" />
            <Circle cx={g.today.x} cy={g.today.y} r={5} fill={th.c.surface} stroke={th.c.primary} strokeWidth={2} />
          </>
        )}
      </Svg>
      {g.today && todayLabel !== '' && (
        <View style={{ position: 'absolute', left: Math.min(Math.max(g.today.x + 4, 0), w - 60), top: 0 }}>
          <T v="caption" color="inkSecondary">{todayLabel}</T>
        </View>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {edgeLabels.map((l, i) => (
          <T key={i} v="caption" color="inkTertiary">{l}</T>
        ))}
      </View>
    </View>
  );
}
