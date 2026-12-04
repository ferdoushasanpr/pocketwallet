import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeftRight, Edit3, Plus } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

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
import { accountRepository } from '@/database/repositories/accountRepository';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { transferRepository } from '@/database/repositories/transferRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Account, ActivityItem, Transaction, Transfer } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { addDays, formatDisplayDateTime, todayDateString } from '@/utils/date';

export default function AccountDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, settings, dataVersion } = useApp();

  const [account, setAccount] = useState<Account | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [rangeMode, setRangeMode] = useState<'30d' | 'all'>('30d');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const start30d = rangeMode === '30d' ? addDays(todayDateString(), -30) : undefined;
      const [acc, txs, trfs] = await Promise.all([
        accountRepository.getById(id),
        transactionRepository.query({ accountId: id, startDate: start30d, sortBy: 'newest' }),
        transferRepository.getAll({ accountId: id, startDate: start30d }),
      ]);
      if (!active) return;
      setAccount(acc);
      setTransactions(txs);
      setTransfers(trfs);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, rangeMode, dataVersion]);

  const activity = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [
      ...transactions.map((t) => ({ kind: 'transaction' as const, date: t.transactionDate, data: t })),
      ...transfers.map((tr) => ({ kind: 'transfer' as const, date: tr.transferDate, data: tr })),
    ];
    return items.sort((a, b) => (a.date < b.date ? 1 : -1));
  }, [transactions, transfers]);

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Account Details" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  if (!account) {
    return (
      <ScreenContainer>
        <AppHeader title="Account Details" />
        <EmptyState
          title="Account not found"
          message="This account may have been removed."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AppHeader
        title={account.name}
        subtitle={account.provider || account.type.replace('_', ' ')}
        rightElement={
          <Pressable
            onPress={() => router.push(`/account/form?id=${account.id}`)}
            style={[styles.editBtn, { backgroundColor: palette.surfaceMuted }]}>
            <Edit3 size={18} color={palette.text} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={[styles.balanceCard, { backgroundColor: account.color }]}>
          <View style={styles.balanceHeader}>
            <IconBadge
              name={account.icon}
              color="#FFFFFF"
              size={22}
              containerSize={44}
              softBackground={false}
            />
            <Text style={[Typography.caption, { color: 'rgba(255,255,255,0.9)' }]}>
              Current Balance
            </Text>
          </View>
          <Text style={[Typography.hero, { color: '#FFFFFF', marginTop: 10 }]}>
            {formatCurrency(account.currentBalanceMinor, settings.currency)}
          </Text>
          <Text style={[Typography.caption, { color: 'rgba(255,255,255,0.85)', marginTop: 6 }]}>
            Opening Balance: {formatCurrency(account.openingBalanceMinor, settings.currency)}
          </Text>
        </Card>

        <View style={styles.actionStrip}>
          <Pressable
            onPress={() => router.push(`/transaction/add?type=expense&accountId=${account.id}`)}
            style={[styles.actionBtn, { backgroundColor: palette.expenseSoft }]}>
            <Plus size={15} color={palette.expense} />
            <Text style={[Typography.caption, { color: palette.expense }]}>Expense</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push(`/transaction/add?type=income&accountId=${account.id}`)}
            style={[styles.actionBtn, { backgroundColor: palette.incomeSoft }]}>
            <Plus size={15} color={palette.income} />
            <Text style={[Typography.caption, { color: palette.income }]}>Income</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push(`/transfer?fromAccountId=${account.id}`)}
            style={[styles.actionBtn, { backgroundColor: palette.primarySoft }]}>
            <ArrowLeftRight size={15} color={palette.primaryDark} />
            <Text style={[Typography.caption, { color: palette.primaryDark }]}>Transfer</Text>
          </Pressable>
        </View>

        <View style={styles.historyHeader}>
          <Text style={[Typography.h3, { color: palette.text }]}>Account History</Text>
          <View style={[styles.toggleBar, { backgroundColor: palette.surfaceMuted }]}>
            {(['30d', 'all'] as const).map((m) => (
              <Pressable
                key={m}
                onPress={() => setRangeMode(m)}
                style={[
                  styles.toggleItem,
                  rangeMode === m && { backgroundColor: palette.surface },
                ]}>
                <Text style={[Typography.micro, { color: palette.text }]}>
                  {m === '30d' ? 'Last 30 Days' : 'All'}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <Card style={{ padding: Spacing.sm }}>
          {activity.length === 0 ? (
            <EmptyState
              title="No activity in this range"
              message="Transactions and transfers for this account will appear here."
            />
          ) : (
            activity.map((item) => {
              if (item.kind === 'transaction') {
                return (
                  <TransactionRow
                    key={`tx_${item.data.id}`}
                    transaction={item.data}
                    onPress={() => router.push(`/transaction/${item.data.id}`)}
                  />
                );
              }
              const tr = item.data;
              const isIncoming = tr.toAccountId === account.id;
              return (
                <View
                  key={`tr_${tr.id}`}
                  style={[styles.trRow, { borderBottomColor: palette.borderSubtle }]}>
                  <IconBadge
                    name="ArrowLeftRight"
                    color={palette.info}
                    size={18}
                    containerSize={42}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>
                      {isIncoming
                        ? `Transfer from ${tr.fromAccountName}`
                        : `Transfer to ${tr.toAccountName}`}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      {formatDisplayDateTime(tr.transferDate, settings.dateFormat)}
                      {tr.description ? ` • ${tr.description}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      Typography.bodyBold,
                      { color: isIncoming ? palette.income : palette.expense },
                    ]}>
                    {isIncoming ? '+' : '-'}
                    {formatCurrency(tr.amountMinor, settings.currency)}
                  </Text>
                </View>
              );
            })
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
  balanceCard: {
    padding: Spacing.xl,
  },
  balanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  actionStrip: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 11,
    borderRadius: Radii.lg,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radii.md,
  },
  toggleItem: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.sm,
  },
  trRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 12,
    paddingHorizontal: Spacing.md,
    borderBottomWidth: 1,
  },
});
