import React, { useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg';

import { useApp } from '@/context/AppContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { formatCurrency } from '@/utils/currency';

export interface BarChartDatum {
  label: string;
  incomeMinor: number;
  expenseMinor: number;
}

interface InteractiveBarChartProps {
  data: BarChartDatum[];
  currency: string;
  height?: number;
}

export function InteractiveBarChart({
  data,
  currency,
  height = 190,
}: InteractiveBarChartProps) {
  const { palette } = useApp();
  const [width, setWidth] = useState(320);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);

  const hasValues = useMemo(
    () => data.some((d) => d.incomeMinor > 0 || d.expenseMinor > 0),
    [data],
  );

  const maxVal = useMemo(() => {
    const m = Math.max(
      1,
      ...data.flatMap((d) => [d.incomeMinor, d.expenseMinor]),
    );
    return m;
  }, [data]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 40) setWidth(w);
  };

  if (!hasValues) {
    return (
      <View style={[styles.emptyBox, { backgroundColor: palette.surfaceMuted }]}>
        <Text style={[Typography.caption, { color: palette.textSecondary }]}>
          Add income or expenses to view the comparison chart.
        </Text>
      </View>
    );
  }

  const paddingTop = 14;
  const paddingBottom = 26;
  const paddingHorizontal = 8;
  const plotHeight = height - paddingTop - paddingBottom;
  const plotWidth = width - paddingHorizontal * 2;
  const groupWidth = plotWidth / Math.max(1, data.length);
  const barWidth = Math.max(6, Math.min(16, groupWidth * 0.28));
  const labelStep = data.length > 10 ? Math.max(1, Math.ceil(data.length / 7)) : 1;
  const selectedDatum = selectedIdx !== null ? data[selectedIdx] : null;

  return (
    <View onLayout={handleLayout} style={styles.container}>
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.income }]} />
          <Text style={[Typography.micro, { color: palette.textSecondary }]}>Income</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: palette.expense }]} />
          <Text style={[Typography.micro, { color: palette.textSecondary }]}>Expenses</Text>
        </View>
      </View>

      <Svg width={width} height={height}>
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = paddingTop + plotHeight * (1 - ratio);
          return (
            <Line
              key={idx}
              x1={paddingHorizontal}
              x2={width - paddingHorizontal}
              y1={y}
              y2={y}
              stroke={palette.borderSubtle}
              strokeDasharray="3,3"
              strokeWidth={1}
            />
          );
        })}

        {data.map((d, idx) => {
          const centerX = paddingHorizontal + groupWidth * idx + groupWidth / 2;
          const incH = Math.max(d.incomeMinor > 0 ? 4 : 0, (d.incomeMinor / maxVal) * plotHeight);
          const expH = Math.max(d.expenseMinor > 0 ? 4 : 0, (d.expenseMinor / maxVal) * plotHeight);
          const isSelected = selectedIdx === idx;

          return (
            <React.Fragment key={`${d.label}-${idx}`}>
              {isSelected ? (
                <Rect
                  x={centerX - groupWidth * 0.42}
                  y={paddingTop - 4}
                  width={groupWidth * 0.84}
                  height={plotHeight + 8}
                  rx={6}
                  fill={palette.surfaceMuted}
                />
              ) : null}
              <Rect
                x={centerX - barWidth - 2}
                y={paddingTop + plotHeight - incH}
                width={barWidth}
                height={incH}
                rx={4}
                fill={palette.income}
                onPress={() => setSelectedIdx(isSelected ? null : idx)}
              />
              <Rect
                x={centerX + 2}
                y={paddingTop + plotHeight - expH}
                width={barWidth}
                height={expH}
                rx={4}
                fill={palette.expense}
                onPress={() => setSelectedIdx(isSelected ? null : idx)}
              />
              {idx % labelStep === 0 || idx === data.length - 1 ? (
                <SvgText
                  x={centerX}
                  y={height - 6}
                  fontSize={10}
                  fontWeight={isSelected ? '700' : '500'}
                  fill={isSelected ? palette.primary : palette.textMuted}
                  textAnchor="middle">
                  {d.label}
                </SvgText>
              ) : null}
            </React.Fragment>
          );
        })}
      </Svg>

      {selectedDatum ? (
        <Pressable
          onPress={() => setSelectedIdx(null)}
          style={[styles.tooltip, { backgroundColor: palette.surfaceMuted }]}>
          <Text style={[Typography.micro, { color: palette.textSecondary }]}>
            {selectedDatum.label}
          </Text>
          <Text style={[Typography.caption, { color: palette.income }]}>
            Income: {formatCurrency(selectedDatum.incomeMinor, currency)}
          </Text>
          <Text style={[Typography.caption, { color: palette.expense }]}>
            Expense: {formatCurrency(selectedDatum.expenseMinor, currency)}
          </Text>
        </Pressable>
      ) : (
        <Text style={[Typography.micro, { color: palette.textMuted, textAlign: 'center' }]}>
          Tap any bar pair to inspect exact amounts
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.xs,
  },
  legendRow: {
    flexDirection: 'row',
    gap: Spacing.lg,
    justifyContent: 'flex-end',
    marginBottom: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tooltip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radii.md,
    gap: Spacing.sm,
  },
  emptyBox: {
    padding: Spacing.xl,
    borderRadius: Radii.lg,
    alignItems: 'center',
  },
});
