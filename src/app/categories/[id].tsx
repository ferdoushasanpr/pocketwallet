import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { TransactionRow } from '@/components/cards/TransactionRow';
import { IconBadge } from '@/components/common/IconBadge';
import {
  AppHeader,
  Card,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { Spacing, Typography } from '@/theme/tokens';
import { Category, Transaction } from '@/types';
import { formatCurrency } from '@/utils/currency';

export default function CategoryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, settings, dataVersion } = useApp();

  const [category, setCategory] = useState<Category | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const [cat, txs] = await Promise.all([
        categoryRepository.getById(id),
        transactionRepository.query({ categoryId: id, sortBy: 'newest' }),
      ]);
      if (!active) return;
      setCategory(cat);
      setTransactions(txs);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, dataVersion]);

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Category Report" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  if (!category) {
    return (
      <ScreenContainer>
        <AppHeader title="Category Report" />
        <EmptyState
          title="Category not found"
          message="This category may have been deleted or reassigned."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const totalMinor = transactions.reduce((s, t) => s + t.amountMinor, 0);

  return (
    <ScreenContainer>
      <AppHeader
        title={category.name}
        subtitle={`${category.type.toUpperCase()} Category`}
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.summaryCard}>
          <IconBadge name={category.icon} color={category.color} size={26} containerSize={54} />
          <View style={{ flex: 1 }}>
            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              Total ({transactions.length} transactions)
            </Text>
            <Text
              style={[
                Typography.h1,
                { color: category.type === 'income' ? palette.income : palette.expense },
              ]}>
              {formatCurrency(totalMinor, settings.currency)}
            </Text>
          </View>
        </Card>

        <Card style={{ padding: Spacing.sm }}>
          {transactions.length === 0 ? (
            <EmptyState
              title="No transactions yet"
              message="Transactions assigned to this category will appear here."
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
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
