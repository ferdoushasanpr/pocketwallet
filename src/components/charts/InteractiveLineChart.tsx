import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { useApp } from '@/context/AppContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { formatCurrency } from '@/utils/currency';

export interface LineChartPoint {
  label: string;
  amountMinor: number;
  subtitle?: string;
}

interface InteractiveLineChartProps {
  data: LineChartPoint[];
  currency: string;
  height?: number;
  color?: string;
}

export function InteractiveLineChart({
  data,
  currency,
  height = 175,
  color,
}: InteractiveLineChartProps) {
  const { palette } = useApp();
  const [width, setWidth] = useState(320);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const lineColor = color ?? palette.primary;

  const hasValues = useMemo(() => data.some((d) => d.amountMinor > 0), [data]);
  const maxVal = useMemo(() => Math.max(1, ...data.map((d) => d.amountMinor)), [data]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 40) setWidth(w);
  };

  if (data.length === 0 || !hasValues) {
    return (
      <View style={[styles.emptyBox, { backgroundColor: palette.surfaceMuted }]}>
        <Text style={[Typography.caption, { color: palette.textSecondary }]}>
          Not enough spending activity to plot a trend line yet.
        </Text>
      </View>
    );
  }

  const paddingTop = 16;
  const paddingBottom = 26;
  const paddingX = 14;
  const plotW = width - paddingX * 2;
  const plotH = height - paddingTop - paddingBottom;
  const stepX = data.length > 1 ? plotW / (data.length - 1) : 0;

  const coords = data.map((d, i) => {
    const x = data.length === 1 ? paddingX + plotW / 2 : paddingX + i * stepX;
    const y = paddingTop + plotH - (d.amountMinor / maxVal) * plotH;
    return { x, y, datum: d };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x} ${c.y}`)
    .join(' ');
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${paddingTop + plotH} L ${coords[0].x} ${paddingTop + plotH} Z`;

  const labelStep = Math.max(1, Math.ceil(data.length / 6));
  const selected = selectedIdx !== null ? coords[selectedIdx] : null;

  return (
    <View onLayout={handleLayout} style={styles.container}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="pwLineGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={lineColor} stopOpacity="0.28" />
            <Stop offset="100%" stopColor={lineColor} stopOpacity="0.02" />
          </LinearGradient>
        </Defs>

        {[0, 0.5, 1].map((ratio, idx) => {
          const y = paddingTop + plotH * (1 - ratio);
          return (
            <Line
              key={idx}
              x1={paddingX}
              x2={width - paddingX}
              y1={y}
              y2={y}
              stroke={palette.borderSubtle}
              strokeDasharray="3,3"
              strokeWidth={1}
            />
          );
        })}

        <Path d={areaPath} fill="url(#pwLineGrad)" />
        <Path d={linePath} stroke={lineColor} strokeWidth={2.5} fill="none" />

        {coords.map((c, idx) => {
          const isSelected = selectedIdx === idx;
          const showLabel = idx % labelStep === 0 || idx === coords.length - 1;
          return (
            <React.Fragment key={idx}>
              {(c.datum.amountMinor > 0 || isSelected || data.length <= 10) && (
                <Circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 6 : 3.5}
                  fill={isSelected ? palette.surface : lineColor}
                  stroke={lineColor}
                  strokeWidth={isSelected ? 3 : 1.5}
                  onPress={() => setSelectedIdx(isSelected ? null : idx)}
                />
              )}
              {showLabel ? (
                <SvgText
                  x={c.x}
                  y={height - 6}
                  fontSize={10}
                  fill={isSelected ? lineColor : palette.textMuted}
                  textAnchor="middle">
                  {c.datum.label}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>

      {selected ? (
        <Pressable
          onPress={() => setSelectedIdx(null)}
          style={[styles.tooltip, { backgroundColor: palette.surfaceMuted }]}>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            {selected.datum.subtitle ?? `Day ${selected.datum.label}`}
          </Text>
          <Text style={[Typography.bodyBold, { color: palette.text }]}>
            {formatCurrency(selected.datum.amountMinor, currency)}
          </Text>
        </Pressable>
      ) : (
        <Text style={[Typography.micro, { color: palette.textMuted, textAlign: 'center' }]}>
          Tap a data point to inspect daily spending
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  tooltip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
  },
  emptyBox: {
    padding: Spacing.xl,
    borderRadius: Radii.lg,
    alignItems: 'center',
  },
});
