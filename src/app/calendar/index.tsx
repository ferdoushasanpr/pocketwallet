import { router } from 'expo-router';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { TransactionRow } from '@/components/cards/TransactionRow';
import {
  AppHeader,
  Card,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Transaction } from '@/types';
import { formatCurrency } from '@/utils/currency';
import {
  addDays,
  daysInMonth,
  extractDatePart,
  formatDisplayDate,
  getMonthLabel,
  getMonthRange,
  getOrderedWeekdayLabels,
  getWeekRange,
  pad2,
  todayDateString,
} from '@/utils/date';

export default function FinancialCalendarScreen() {
  const { palette, settings, dataVersion } = useApp();
  const today = todayDateString();
  const nowDate = new Date();

  const [viewMode, setViewMode] = useState<'month' | 'week'>('month');
  const [year, setYear] = useState(nowDate.getFullYear());
  const [monthIdx, setMonthIdx] = useState(nowDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(today);

  const [dailyMap, setDailyMap] = useState<
    Map<string, { incomeMinor: number; expenseMinor: number }>
  >(new Map());
  const [selectedDayTxs, setSelectedDayTxs] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  const weekRange = useMemo(
    () => getWeekRange(selectedDate, settings.firstDayOfWeek),
    [selectedDate, settings.firstDayOfWeek],
  );

  const monthRange = useMemo(() => getMonthRange(year, monthIdx), [year, monthIdx]);

  useEffect(() => {
    let active = true;
    (async () => {
      const range =
        viewMode === 'month'
          ? { start: monthRange.start, end: monthRange.end }
          : { start: weekRange.start, end: weekRange.end };

      const [dailyTotals, dayTxs] = await Promise.all([
        transactionRepository.getDailyTotalsForRange(range.start, range.end),
        transactionRepository.query({
          startDate: selectedDate,
          endDate: selectedDate,
          sortBy: 'newest',
        }),
      ]);

      if (!active) return;
      const map = new Map<string, { incomeMinor: number; expenseMinor: number }>();
      for (const d of dailyTotals) {
        map.set(d.date, { incomeMinor: d.incomeMinor, expenseMinor: d.expenseMinor });
      }
      setDailyMap(map);
      setSelectedDayTxs(dayTxs);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [viewMode, monthRange.start, monthRange.end, weekRange.start, weekRange.end, selectedDate, dataVersion]);

  const shiftPeriod = (delta: number) => {
    if (viewMode === 'month') {
      const next = new Date(year, monthIdx + delta, 1);
      setYear(next.getFullYear());
      setMonthIdx(next.getMonth());
      setSelectedDate(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}-01`);
    } else {
      const nextDate = addDays(selectedDate, delta * 7);
      setSelectedDate(nextDate);
      const [y, m] = nextDate.split('-').map((n) => parseInt(n, 10));
      setYear(y);
      setMonthIdx(m - 1);
    }
  };

  const weekdayLabels = useMemo(
    () => getOrderedWeekdayLabels(settings.firstDayOfWeek),
    [settings.firstDayOfWeek],
  );

  const calendarCells = useMemo(() => {
    if (viewMode === 'week') {
      return Array.from({ length: 7 }, (_, i) => {
        const dateStr = addDays(weekRange.start, i);
        return {
          dateStr,
          dayNum: parseInt(dateStr.slice(8, 10), 10),
          inMonth: true,
        };
      });
    }

    const totalDays = daysInMonth(year, monthIdx);
    const firstDow = new Date(year, monthIdx, 1).getDay();
    const leadingBlanks = (firstDow - settings.firstDayOfWeek + 7) % 7;
    const cells: { dateStr: string | null; dayNum: number | null; inMonth: boolean }[] = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ dateStr: null, dayNum: null, inMonth: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      const dateStr = `${year}-${pad2(monthIdx + 1)}-${pad2(d)}`;
      cells.push({ dateStr, dayNum: d, inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ dateStr: null, dayNum: null, inMonth: false });
    }
    return cells;
  }, [viewMode, weekRange.start, year, monthIdx, settings.firstDayOfWeek]);

  const selectedTotals = dailyMap.get(selectedDate) ?? {
    incomeMinor: 0,
    expenseMinor: 0,
  };

  // Also compute period summary across visible range
  const periodTotals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const v of dailyMap.values()) {
      inc += v.incomeMinor;
      exp += v.expenseMinor;
    }
    return { inc, exp };
  }, [dailyMap]);

  return (
    <ScreenContainer>
      <AppHeader
        title="Financial Calendar"
        rightElement={
          <Pressable
            onPress={() => {
              const dt = new Date();
              setYear(dt.getFullYear());
              setMonthIdx(dt.getMonth());
              setSelectedDate(today);
            }}
            style={[styles.todayBtn, { backgroundColor: palette.primarySoft }]}>
            <Text style={[Typography.micro, { color: palette.primaryDark }]}>Today</Text>
          </Pressable>
        }
      />

      {loading ? (
        <LoadingView />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* View Toggle */}
          <View style={[styles.toggleBar, { backgroundColor: palette.surfaceMuted }]}>
            {(['month', 'week'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setViewMode(m)}
                style={[styles.toggleBtn, viewMode === m && { backgroundColor: palette.surface }]}>
                <Text style={[Typography.caption, { color: palette.text }]}>
                  {m === 'month' ? 'Monthly View' : 'Weekly View'}
                </Text>
              </Pressable>
            ))}
          </View>

          <Card style={{ gap: Spacing.md }}>
            <View style={styles.navRow}>
              <Pressable
                onPress={() => shiftPeriod(-1)}
                style={[styles.arrowBtn, { backgroundColor: palette.surfaceMuted }]}>
                <ChevronLeft size={19} color={palette.text} />
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <Text style={[Typography.h3, { color: palette.text }]}>
                  {viewMode === 'month'
                    ? getMonthLabel(year, monthIdx)
                    : `${formatDisplayDate(weekRange.start, settings.dateFormat)} – ${formatDisplayDate(weekRange.end, settings.dateFormat)}`}
                </Text>
                <Text style={[Typography.micro, { color: palette.textMuted }]}>
                  In: {formatCurrency(periodTotals.inc, settings.currency, { compact: true })} • Out:{' '}
                  {formatCurrency(periodTotals.exp, settings.currency, { compact: true })}
                </Text>
              </View>
              <Pressable
                onPress={() => shiftPeriod(1)}
                style={[styles.arrowBtn, { backgroundColor: palette.surfaceMuted }]}>
                <ChevronRight size={19} color={palette.text} />
              </Pressable>
            </View>

            {/* Weekday Header */}
            <View style={styles.weekHeader}>
              {weekdayLabels.map((lbl) => (
                <Text
                  key={lbl}
                  style={[Typography.micro, { color: palette.textMuted, width: '14.28%', textAlign: 'center' }]}>
                  {lbl}
                </Text>
              ))}
            </View>

            {/* Grid */}
            <View style={styles.grid}>
              {calendarCells.map((cell, idx) => {
                if (!cell.dateStr) {
                  return <View key={`blank_${idx}`} style={styles.cell} />;
                }
                const stat = dailyMap.get(cell.dateStr);
                const hasIncome = (stat?.incomeMinor ?? 0) > 0;
                const hasExpense = (stat?.expenseMinor ?? 0) > 0;
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === today;

                return (
                  <Pressable
                    key={cell.dateStr}
                    onPress={() => setSelectedDate(cell.dateStr!)}
                    style={[
                      styles.cell,
                      isSelected && { backgroundColor: palette.primary },
                      !isSelected && isToday && { borderWidth: 1.5, borderColor: palette.primary },
                    ]}>
                    <Text
                      style={[
                        Typography.caption,
                        { color: isSelected ? palette.primaryText : palette.text },
                      ]}>
                      {cell.dayNum}
                    </Text>
                    <View style={styles.dotsRow}>
                      {hasIncome && (
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: isSelected ? '#FFFFFF' : palette.income },
                          ]}
                        />
                      )}
                      {hasExpense && (
                        <View
                          style={[
                            styles.dot,
                            { backgroundColor: isSelected ? '#ECFCCB' : palette.expense },
                          ]}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Selected Date Summary */}
          <Card style={{ gap: Spacing.md }}>
            <View style={styles.selectedHeader}>
              <View>
                <Text style={[Typography.h3, { color: palette.text }]}>
                  {formatDisplayDate(selectedDate, settings.dateFormat)}
                </Text>
                <Text style={[Typography.micro, { color: palette.textMuted }]}>
                  {selectedDayTxs.length} transaction(s)
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[Typography.caption, { color: palette.income }]}>
                  +{formatCurrency(selectedTotals.incomeMinor, settings.currency)}
                </Text>
                <Text style={[Typography.caption, { color: palette.expense }]}>
                  -{formatCurrency(selectedTotals.expenseMinor, settings.currency)}
                </Text>
              </View>
            </View>

            {selectedDayTxs.length === 0 ? (
              <EmptyState
                title="No activity on this date"
                message={`No income or expenses recorded on ${extractDatePart(selectedDate)}.`}
                actionLabel="Add Transaction"
                onAction={() => router.push('/transaction/add')}
              />
            ) : (
              selectedDayTxs.map((tx) => (
                <TransactionRow
                  key={tx.id}
                  transaction={tx}
                  onPress={() => router.push(`/transaction/${tx.id}`)}
                />
              ))
            )}
          </Card>
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  todayBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  toggleBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.lg,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radii.md,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeader: {
    flexDirection: 'row',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cell: {
    width: '14.28%',
    height: 46,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 3,
    height: 6,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  selectedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
