import { router, useLocalSearchParams } from 'expo-router';
import { Edit3 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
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
import { budgetService } from '@/services/budgetService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { BudgetProgress, Transaction } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';

export default function BudgetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, settings, dataVersion } = useApp();

  const [budget, setBudget] = useState<BudgetProgress | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const all = await budgetService.getBudgetsWithProgress(settings.firstDayOfWeek);
      const found = all.find((b) => b.id === id) ?? null;
      if (!active) return;
      setBudget(found);
      if (found) {
        const txs = await transactionRepository.query({
          type: 'expense',
          categoryId: found.categoryId ?? undefined,
          startDate: found.periodStart,
          endDate: found.periodEnd,
          sortBy: 'newest',
        });
        if (!active) return;
        setTransactions(txs);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, settings.firstDayOfWeek, dataVersion]);

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Budget Details" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  if (!budget) {
    return (
      <ScreenContainer>
        <AppHeader title="Budget Details" />
        <EmptyState
          title="Budget not found"
          message="This budget may have been deleted."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const statusColor =
    budget.status === 'exceeded'
      ? palette.expense
      : budget.status === 'warning'
        ? palette.warning
        : palette.primary;

  return (
    <ScreenContainer>
      <AppHeader
        title={budget.name}
        subtitle={`${formatDisplayDate(budget.periodStart, settings.dateFormat)} – ${formatDisplayDate(budget.periodEnd, settings.dateFormat)}`}
        rightElement={
          <Pressable
            onPress={() => router.push(`/budget/form?id=${budget.id}`)}
            style={[styles.editBtn, { backgroundColor: palette.surfaceMuted }]}>
            <Edit3 size={18} color={palette.text} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: Spacing.md }}>
          <View style={styles.rowBetween}>
            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              Effective Budget
            </Text>
            <Text style={[Typography.h2, { color: palette.text }]}>
              {formatCurrency(budget.effectiveBudgetMinor, settings.currency)}
            </Text>
          </View>

          {budget.carryForward && (
            <View style={styles.rowBetween}>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Includes Carry-Forward
              </Text>
              <Text style={[Typography.bodyBold, { color: palette.primary }]}>
                +{formatCurrency(budget.carryForwardMinor, settings.currency)}
              </Text>
            </View>
          )}

          <View style={[styles.track, { backgroundColor: palette.surfaceMuted }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(100, budget.usagePercent)}%`,
                  backgroundColor: statusColor,
                },
              ]}
            />
          </View>

          <View style={styles.rowBetween}>
            <Text style={[Typography.bodyBold, { color: palette.expense }]}>
              Spent: {formatCurrency(budget.spentMinor, settings.currency)}
            </Text>
            <Text
              style={[
                Typography.bodyBold,
                { color: budget.remainingMinor >= 0 ? palette.income : palette.expense },
              ]}>
              {budget.remainingMinor >= 0
                ? `Left: ${formatCurrency(budget.remainingMinor, settings.currency)}`
                : `Over: ${formatCurrency(Math.abs(budget.remainingMinor), settings.currency)}`}
            </Text>
          </View>

          <Text style={[Typography.micro, { color: palette.textMuted }]}>
            Alert thresholds: {budget.alertThresholds.map((t) => `${t}%`).join(', ') || 'None'}
          </Text>
        </Card>

        <Text style={[Typography.h3, { color: palette.text }]}>
          Transactions in Period ({transactions.length})
        </Text>

        <Card style={{ padding: Spacing.sm }}>
          {transactions.length === 0 ? (
            <EmptyState
              title="No expenses yet"
              message="Expenses matching this budget's period and category will show here."
            />
          ) : (
            transactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                onPress={() => router.push(`/transaction/${tx.id}`)}
              />
            ))
          )}
        </Card>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  editBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  track: {
    height: 11,
    borderRadius: 6,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 6,
  },
});
