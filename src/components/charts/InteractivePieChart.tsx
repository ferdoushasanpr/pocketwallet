import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { useApp } from '@/context/AppContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { CategoryBreakdownItem } from '@/types';
import { formatCurrency } from '@/utils/currency';

interface InteractivePieChartProps {
  data: CategoryBreakdownItem[];
  currency: string;
  size?: number;
  onSelectCategory?: (item: CategoryBreakdownItem) => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export function InteractivePieChart({
  data,
  currency,
  size = 180,
  onSelectCategory,
}: InteractivePieChartProps) {
  const { palette } = useApp();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const totalMinor = useMemo(
    () => data.reduce((sum, item) => sum + item.totalMinor, 0),
    [data],
  );

  const slices = useMemo(() => {
    if (totalMinor <= 0) return [];
    let currentAngle = 0;
    return data.slice(0, 8).map((item) => {
      const sweep = (item.totalMinor / totalMinor) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweep;
      currentAngle = endAngle;
      return {
        item,
        startAngle,
        endAngle,
        isFullCircle: sweep >= 359.5,
      };
    });
  }, [data, totalMinor]);

  const activeItem =
    data.find((d) => d.categoryId === selectedId) ?? (data.length > 0 ? data[0] : null);

  if (data.length === 0 || totalMinor === 0) {
    return (
      <View style={[styles.emptyBox, { backgroundColor: palette.surfaceMuted }]}>
        <Text style={[Typography.caption, { color: palette.textSecondary }]}>
          No category spending recorded for this period yet.
        </Text>
      </View>
    );
  }

  const strokeWidth = 26;
  const radius = (size - strokeWidth) / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;

  return (
    <View style={styles.wrapper}>
      <View style={styles.chartRow}>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size}>
            <G>
              {slices.map((s) => {
                const isSelected = selectedId === s.item.categoryId;
                const r = isSelected ? radius + 3 : radius;
                if (s.isFullCircle) {
                  return (
                    <Circle
                      key={s.item.categoryId}
                      cx={cx}
                      cy={cy}
                      r={r}
                      stroke={s.item.categoryColor}
                      strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                      fill="none"
                      onPress={() => {
                        setSelectedId(s.item.categoryId);
                      }}
                    />
                  );
                }
                const d = describeArc(cx, cy, r, s.startAngle, Math.max(s.startAngle + 1, s.endAngle - 1.2));
                return (
                  <Path
                    key={s.item.categoryId}
                    d={d}
                    stroke={s.item.categoryColor}
                    strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                    strokeLinecap="butt"
                    fill="none"
                    onPress={() => {
                      setSelectedId(s.item.categoryId);
                    }}
                  />
                );
              })}
            </G>
          </Svg>
          <View style={styles.centerLabel} pointerEvents="none">
            <Text style={[Typography.micro, { color: palette.textMuted }]}>
              {selectedId && activeItem ? activeItem.categoryName : 'Total'}
            </Text>
            <Text
              style={[Typography.bodyBold, { color: palette.text, textAlign: 'center' }]}
              numberOfLines={1}>
              {formatCurrency(
                selectedId && activeItem ? activeItem.totalMinor : totalMinor,
                currency,
                { compact: true },
              )}
            </Text>
            {selectedId && activeItem ? (
              <Text style={[Typography.micro, { color: palette.primary }]}>
                {activeItem.percentage}%
              </Text>
            ) : null}
          </View>
        </View>

        <View style={styles.legend}>
          {data.slice(0, 6).map((item) => {
            const isSelected = selectedId === item.categoryId;
            return (
              <Pressable
                key={item.categoryId}
                onPress={() => {
                  setSelectedId(isSelected ? null : item.categoryId);
                  if (isSelected && onSelectCategory) {
                    onSelectCategory(item);
                  }
                }}
                onLongPress={() => onSelectCategory?.(item)}
                style={[
                  styles.legendRow,
                  isSelected && { backgroundColor: palette.surfaceMuted, borderRadius: Radii.sm },
                ]}>
                <View style={[styles.dot, { backgroundColor: item.categoryColor }]} />
                <View style={{ flex: 1 }}>
                  <Text
                    style={[Typography.caption, { color: palette.text }]}
                    numberOfLines={1}>
                    {item.categoryName}
                  </Text>
                  <Text style={[Typography.micro, { color: palette.textMuted }]}>
                    {formatCurrency(item.totalMinor, currency, { omitDecimalsIfWhole: true })} •{' '}
                    {item.percentage}%
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
      {selectedId && activeItem && onSelectCategory ? (
        <Pressable
          onPress={() => onSelectCategory(activeItem)}
          style={[styles.inspectBanner, { backgroundColor: palette.primarySoft }]}>
          <Text style={[Typography.caption, { color: palette.primaryDark }]}>
            {activeItem.categoryName}: {formatCurrency(activeItem.totalMinor, currency)} ({activeItem.transactionCount} tx) — Tap to view history
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.md,
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  centerLabel: {
    position: 'absolute',
    width: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    flex: 1,
    gap: 4,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  inspectBanner: {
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
