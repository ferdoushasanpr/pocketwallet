import { Paperclip } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import { useApp } from '@/context/AppContext';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Transaction } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDateTime } from '@/utils/date';

interface TransactionRowProps {
  transaction: Transaction;
  onPress: () => void;
}

export function TransactionRow({ transaction, onPress }: TransactionRowProps) {
  const { palette, settings } = useApp();
  const isIncome = transaction.type === 'income';
  const amountColor = isIncome ? palette.income : palette.expense;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: palette.borderSubtle },
        pressed && { backgroundColor: palette.surfaceMuted },
      ]}>
      <IconBadge
        name={transaction.categoryIcon ?? 'Tag'}
        color={transaction.categoryColor ?? palette.primary}
        size={19}
        containerSize={42}
      />

      <View style={styles.mid}>
        <View style={styles.titleRow}>
          <Text style={[Typography.bodyBold, { color: palette.text, flexShrink: 1 }]} numberOfLines={1}>
            {transaction.categoryName ?? 'Transaction'}
          </Text>
          {transaction.receiptUri ? (
            <Paperclip size={13} color={palette.textMuted} />
          ) : null}
        </View>
        <Text style={[Typography.caption, { color: palette.textSecondary }]} numberOfLines={1}>
          {transaction.description || transaction.source || transaction.accountName || ''}
        </Text>
        <Text style={[Typography.micro, { color: palette.textMuted }]} numberOfLines={1}>
          {transaction.accountName} • {formatDisplayDateTime(transaction.transactionDate, settings.dateFormat)}
        </Text>
      </View>

      <View style={styles.right}>
        <Text style={[Typography.bodyBold, { color: amountColor }]}>
          {isIncome ? '+' : '-'}
          {formatCurrency(transaction.amountMinor, settings.currency)}
        </Text>
        <View
          style={[
            styles.typePill,
            { backgroundColor: isIncome ? palette.incomeSoft : palette.expenseSoft },
          ]}>
          <Text style={[Typography.micro, { color: amountColor }]}>
            {isIncome ? 'Income' : 'Expense'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
    borderRadius: Radii.md,
  },
  mid: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  right: {
    alignItems: 'flex-end',
    gap: 4,
  },
  typePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
});
