import { router } from 'expo-router';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import {
  Card,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { budgetService } from '@/services/budgetService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { BudgetPeriodType, BudgetProgress } from '@/types';
import { formatCurrency } from '@/utils/currency';

export default function BudgetsScreen() {
  const { palette, settings, dataVersion } = useApp();
  const [budgets, setBudgets] = useState<BudgetProgress[]>([]);
  const [periodFilter, setPeriodFilter] = useState<'all' | BudgetPeriodType>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await budgetService.getBudgetsWithProgress(settings.firstDayOfWeek);
        if (!active) return;
        setBudgets(list);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [settings.firstDayOfWeek, dataVersion]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const list = await budgetService.getBudgetsWithProgress(settings.firstDayOfWeek);
      setBudgets(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filtered = useMemo(
    () =>
      periodFilter === 'all'
        ? budgets
        : budgets.filter((b) => b.periodType === periodFilter),
    [budgets, periodFilter],
  );

  const totals = useMemo(() => {
    const active = filtered.filter((b) => b.isActive);
    const totalBudget = active.reduce((s, b) => s + b.effectiveBudgetMinor, 0);
    const totalSpent = active.reduce((s, b) => s + b.spentMinor, 0);
    return { totalBudget, totalSpent, remaining: totalBudget - totalSpent };
  }, [filtered]);

  if (loading && budgets.length === 0) {
    return (
      <ScreenContainer>
        <LoadingView />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={palette.primary}
          />
        }>
        <View style={styles.headerRow}>
          <Text style={[Typography.h1, { color: palette.text }]}>Budgets</Text>
          <Pressable
            onPress={() => router.push('/budget/form')}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}>
            <Plus size={16} color={palette.primaryText} />
            <Text style={[Typography.caption, { color: palette.primaryText }]}>
              Create Budget
            </Text>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          {(['all', 'monthly', 'weekly', 'yearly'] as const).map((p) => {
            const active = periodFilter === p;
            return (
              <Pressable
                key={p}
                onPress={() => setPeriodFilter(p)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? palette.primarySoft : palette.surface,
                    borderColor: active ? palette.primary : palette.border,
                  },
                ]}>
                <Text
                  style={[
                    Typography.caption,
                    { color: active ? palette.primaryDark : palette.textSecondary },
                  ]}>
                  {p === 'all' ? 'All' : p.charAt(0).toUpperCase() + p.slice(1)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {filtered.length > 0 && (
          <Card style={{ backgroundColor: palette.surface }}>
            <View style={styles.summaryGrid}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.micro, { color: palette.textMuted }]}>
                  Total Budget
                </Text>
                <Text style={[Typography.h3, { color: palette.text }]}>
                  {formatCurrency(totals.totalBudget, settings.currency)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.micro, { color: palette.textMuted }]}>
                  Total Spent
                </Text>
                <Text style={[Typography.h3, { color: palette.expense }]}>
                  {formatCurrency(totals.totalSpent, settings.currency)}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.micro, { color: palette.textMuted }]}>
                  Remaining
                </Text>
                <Text
                  style={[
                    Typography.h3,
                    {
                      color:
                        totals.remaining >= 0 ? palette.income : palette.expense,
                    },
                  ]}>
                  {formatCurrency(totals.remaining, settings.currency)}
                </Text>
              </View>
            </View>
          </Card>
        )}

        {filtered.length === 0 ? (
          <EmptyState
            title="No budgets created"
            message="Set monthly, weekly, yearly, or category spending limits with smart threshold alerts."
            actionLabel="Create Budget"
            onAction={() => router.push('/budget/form')}
          />
        ) : (
          <View style={{ gap: Spacing.md }}>
            {filtered.map((b) => {
              const statusColor =
                b.status === 'exceeded'
                  ? palette.expense
                  : b.status === 'warning'
                    ? palette.warning
                    : palette.primary;
              const statusBg =
                b.status === 'exceeded'
                  ? palette.expenseSoft
                  : b.status === 'warning'
                    ? palette.warningSoft
                    : palette.primarySoft;
              const statusLabel =
                b.status === 'exceeded'
                  ? 'Exceeded'
                  : b.status === 'warning'
                    ? 'Approaching Limit'
                    : 'On Track';
              const barPct = Math.min(100, Math.max(0, b.usagePercent));

              return (
                <Card
                  key={b.id}
                  onPress={() => router.push(`/budget/${b.id}`)}
                  style={{ opacity: b.isActive ? 1 : 0.6 }}>
                  <View style={styles.cardTop}>
                    <IconBadge
                      name={b.categoryIcon ?? 'PieChart'}
                      color={b.categoryColor ?? palette.primary}
                      size={20}
                      containerSize={42}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]} numberOfLines={1}>
                        {b.name}
                      </Text>
                      <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                        {b.periodType.toUpperCase()} • {b.categoryName ?? 'All Categories'}
                        {b.carryForward && b.carryForwardMinor > 0
                          ? ` (+${formatCurrency(b.carryForwardMinor, settings.currency, { omitDecimalsIfWhole: true })} carry-forward)`
                          : ''}
                      </Text>
                    </View>
                    <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                      {b.status === 'normal' ? (
                        <CheckCircle2 size={12} color={statusColor} />
                      ) : (
                        <AlertTriangle size={12} color={statusColor} />
                      )}
                      <Text style={[Typography.micro, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                    </View>
                  </View>

                  <View style={[styles.progressTrack, { backgroundColor: palette.surfaceMuted }]}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${barPct}%`, backgroundColor: statusColor },
                      ]}
                    />
                  </View>

                  <View style={styles.cardStats}>
                    <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                      Spent: <Text style={{ color: palette.text, fontWeight: '700' }}>{formatCurrency(b.spentMinor, settings.currency)}</Text> of {formatCurrency(b.effectiveBudgetMinor, settings.currency)}
                    </Text>
                    <Text style={[Typography.caption, { color: statusColor, fontWeight: '700' }]}>
                      {b.usagePercent.toFixed(0)}%
                    </Text>
                  </View>

                  <Text
                    style={[
                      Typography.micro,
                      {
                        color: b.remainingMinor >= 0 ? palette.income : palette.expense,
                        marginTop: 4,
                      },
                    ]}>
                    {b.remainingMinor >= 0
                      ? `Remaining: ${formatCurrency(b.remainingMinor, settings.currency)}`
                      : `Over budget by ${formatCurrency(Math.abs(b.remainingMinor), settings.currency)}`}
                  </Text>
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    paddingBottom: 100,
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  filterRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  progressTrack: {
    height: 9,
    borderRadius: 5,
    overflow: 'hidden',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  progressFill: {
    height: '100%',
    borderRadius: 5,
  },
  cardStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
