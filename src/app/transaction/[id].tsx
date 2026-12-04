import { router, useLocalSearchParams } from 'expo-router';
import { Edit3, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import {
  AppHeader,
  Card,
  ConfirmModal,
  EmptyState,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { PAYMENT_METHODS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Transaction } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDateTime } from '@/utils/date';

export default function TransactionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, settings, dataVersion, invalidateData } = useApp();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const item = await transactionRepository.getById(id);
      if (!active) return;
      setTx(item);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, dataVersion]);

  const handleDelete = async () => {
    if (!tx) return;
    await transactionRepository.delete(tx.id);
    setConfirmDelete(false);
    invalidateData();
    router.back();
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Transaction Details" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  if (!tx) {
    return (
      <ScreenContainer>
        <AppHeader title="Transaction Details" />
        <EmptyState
          title="Transaction not found"
          message="This record may have been deleted."
          actionLabel="Go Back"
          onAction={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const isIncome = tx.type === 'income';
  const color = isIncome ? palette.income : palette.expense;
  const pmLabel =
    PAYMENT_METHODS.find((p) => p.value === tx.paymentMethod)?.label ?? tx.paymentMethod;

  return (
    <ScreenContainer>
      <AppHeader
        title="Transaction Details"
        rightElement={
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <Pressable
              onPress={() => router.push(`/transaction/edit/${tx.id}`)}
              style={[styles.headerBtn, { backgroundColor: palette.surfaceMuted }]}>
              <Edit3 size={18} color={palette.text} />
            </Pressable>
            <Pressable
              onPress={() => setConfirmDelete(true)}
              style={[styles.headerBtn, { backgroundColor: palette.expenseSoft }]}>
              <Trash2 size={18} color={palette.expense} />
            </Pressable>
          </View>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={styles.heroCard}>
          <IconBadge
            name={tx.categoryIcon ?? 'Tag'}
            color={tx.categoryColor ?? palette.primary}
            size={28}
            containerSize={60}
          />
          <Text style={[Typography.caption, { color: palette.textSecondary, marginTop: 8 }]}>
            {isIncome ? 'Income' : 'Expense'} • {tx.categoryName}
          </Text>
          <Text style={[Typography.hero, { color, marginTop: 4 }]}>
            {isIncome ? '+' : '-'}
            {formatCurrency(tx.amountMinor, settings.currency)}
          </Text>
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <DetailRow label="Account" value={tx.accountName ?? tx.accountId} />
          <DetailRow label="Category" value={tx.categoryName ?? tx.categoryId} />
          <DetailRow label="Payment Method" value={pmLabel} />
          <DetailRow
            label="Date & Time"
            value={formatDisplayDateTime(tx.transactionDate, settings.dateFormat)}
          />
          {tx.source ? <DetailRow label="Source" value={tx.source} /> : null}
          {tx.description ? <DetailRow label="Description" value={tx.description} /> : null}
        </Card>

        {tx.receiptUri ? (
          <Card style={{ gap: Spacing.sm }}>
            <Text style={[Typography.h3, { color: palette.text }]}>Receipt Image</Text>
            <Image
              source={{ uri: tx.receiptUri }}
              style={styles.receipt}
              resizeMode="cover"
            />
          </Card>
        ) : null}

        <View style={{ flexDirection: 'row', gap: Spacing.md }}>
          <PrimaryButton
            title="Edit"
            variant="secondary"
            icon={<Edit3 size={16} color={palette.text} />}
            onPress={() => router.push(`/transaction/edit/${tx.id}`)}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            title="Delete"
            variant="danger"
            icon={<Trash2 size={16} color="#FFFFFF" />}
            onPress={() => setConfirmDelete(true)}
            style={{ flex: 1 }}
          />
        </View>
      </ScrollView>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Transaction?"
        message="This will permanently remove the transaction and automatically adjust your account balance."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </ScreenContainer>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const { palette } = useApp();
  return (
    <View style={[styles.detailRow, { borderBottomColor: palette.borderSubtle }]}>
      <Text style={[Typography.caption, { color: palette.textSecondary }]}>{label}</Text>
      <Text style={[Typography.bodyBold, { color: palette.text, flex: 1, textAlign: 'right' }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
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
  heroCard: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.lg,
    paddingBottom: Spacing.sm,
    borderBottomWidth: 1,
  },
  receipt: {
    width: '100%',
    height: 260,
    borderRadius: Radii.lg,
  },
});
