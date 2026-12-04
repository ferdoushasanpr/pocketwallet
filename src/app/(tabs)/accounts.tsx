import { router } from 'expo-router';
import { ArrowLeftRight, Plus } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import {
  Card,
  EmptyState,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Account } from '@/types';
import { calculateTotalBalance } from '@/utils/calculations';
import { formatCurrency } from '@/utils/currency';

export default function AccountsScreen() {
  const { palette, settings, dataVersion } = useApp();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await accountRepository.getAll(true);
        if (!active) return;
        setAccounts(list);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const list = await accountRepository.getAll(true);
      setAccounts(list);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const totalBalance = calculateTotalBalance(accounts);

  if (loading && accounts.length === 0) {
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
          <Text style={[Typography.h1, { color: palette.text }]}>Accounts</Text>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <Pressable
              onPress={() => router.push('/transfer')}
              style={[styles.pillBtn, { backgroundColor: palette.surfaceMuted }]}>
              <ArrowLeftRight size={16} color={palette.text} />
              <Text style={[Typography.caption, { color: palette.text }]}>Transfer</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/account/form')}
              style={[styles.pillBtn, { backgroundColor: palette.primary }]}>
              <Plus size={16} color={palette.primaryText} />
              <Text style={[Typography.caption, { color: palette.primaryText }]}>Add</Text>
            </Pressable>
          </View>
        </View>

        <Card style={{ backgroundColor: palette.primaryDark }}>
          <Text style={[Typography.caption, { color: '#ECFCCB' }]}>
            Combined Balance (Active Accounts)
          </Text>
          <Text style={[Typography.hero, { color: '#FFFFFF', marginTop: 4 }]}>
            {formatCurrency(totalBalance, settings.currency)}
          </Text>
          <Text style={[Typography.micro, { color: '#D9F99D', marginTop: 6 }]}>
            {accounts.filter((a) => a.isActive).length} active •{' '}
            {accounts.filter((a) => !a.isActive).length} archived
          </Text>
        </Card>

        {accounts.length === 0 ? (
          <EmptyState
            title="No accounts found"
            message="Create Cash, Bank, bKash, Nagad, or Rocket accounts to start tracking."
            actionLabel="Create Account"
            onAction={() => router.push('/account/form')}
          />
        ) : (
          <View style={{ gap: Spacing.md }}>
            {accounts.map((acc) => (
              <Card
                key={acc.id}
                onPress={() => router.push(`/account/${acc.id}`)}
                style={{ opacity: acc.isActive ? 1 : 0.65 }}>
                <View style={styles.accountRow}>
                  <IconBadge
                    name={acc.icon}
                    color={acc.color}
                    size={22}
                    containerSize={46}
                  />
                  <View style={{ flex: 1 }}>
                    <View style={styles.nameRow}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]} numberOfLines={1}>
                        {acc.name}
                      </Text>
                      {!acc.isActive ? (
                        <View style={[styles.badge, { backgroundColor: palette.surfaceMuted }]}>
                          <Text style={[Typography.micro, { color: palette.textMuted }]}>
                            Archived
                          </Text>
                        </View>
                      ) : null}
                      {!acc.includeInTotal && acc.isActive ? (
                        <View style={[styles.badge, { backgroundColor: palette.warningSoft }]}>
                          <Text style={[Typography.micro, { color: palette.warning }]}>
                            Excluded
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                      {acc.provider ? `${acc.provider} • ` : ''}
                      {acc.type.replace('_', ' ')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={[
                        Typography.h3,
                        {
                          color:
                            acc.currentBalanceMinor >= 0
                              ? palette.text
                              : palette.expense,
                        },
                      ]}>
                      {formatCurrency(acc.currentBalanceMinor, settings.currency)}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      Open: {formatCurrency(acc.openingBalanceMinor, settings.currency, { omitDecimalsIfWhole: true })}
                    </Text>
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}

        <PrimaryButton
          title="Transfer Between Accounts"
          variant="secondary"
          icon={<ArrowLeftRight size={17} color={palette.text} />}
          onPress={() => router.push('/transfer')}
        />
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
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
});
