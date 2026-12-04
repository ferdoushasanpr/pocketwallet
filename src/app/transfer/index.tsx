import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDownUp, ArrowRight, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import {
  AppHeader,
  Card,
  ConfirmModal,
  EmptyState,
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { getCurrencyInfo } from '@/constants/currencies';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { transferRepository } from '@/database/repositories/transferRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Account, Transfer } from '@/types';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDate, todayDateString } from '@/utils/date';
import { validateAmountInput, validateDate, validateTransferInput } from '@/utils/validation';

export default function MoneyTransferScreen() {
  const params = useLocalSearchParams<{ fromAccountId?: string }>();
  const { palette, settings, dataVersion, invalidateData } = useApp();
  const currencyInfo = getCurrencyInfo(settings.currency);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [fromId, setFromId] = useState(params.fromAccountId ?? '');
  const [toId, setToId] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [dateStr, setDateStr] = useState(todayDateString());
  const [description, setDescription] = useState('');
  const [enforceBalance, setEnforceBalance] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transfer | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const [accs, recentTransfers] = await Promise.all([
        accountRepository.getAll(false),
        transferRepository.getAll({ limit: 15 }),
      ]);
      if (!active) return;
      setAccounts(accs);
      setTransfers(recentTransfers);

      if (accs.length >= 2) {
        const first = params.fromAccountId || accs[0].id;
        setFromId((prev) => prev || first);
        setToId((prev) => {
          if (prev && prev !== first) return prev;
          return accs.find((a) => a.id !== first)?.id ?? '';
        });
      } else if (accs.length === 1) {
        setFromId(accs[0].id);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [params.fromAccountId, dataVersion]);

  const swapAccounts = () => {
    const oldFrom = fromId;
    setFromId(toId);
    setToId(oldFrom);
    setError(undefined);
  };

  const handleTransfer = async () => {
    setError(undefined);
    const amtCheck = validateAmountInput(amountStr, settings.currency, { allowZero: false });
    if (!amtCheck.valid || amtCheck.amountMinor === undefined) {
      setError(amtCheck.error);
      return;
    }
    const dateCheck = validateDate(dateStr);
    if (!dateCheck.valid) {
      setError(dateCheck.error);
      return;
    }

    const fromAcc = accounts.find((a) => a.id === fromId);
    const check = validateTransferInput({
      fromAccountId: fromId,
      toAccountId: toId,
      amountMinor: amtCheck.amountMinor,
      fromAccountBalanceMinor: fromAcc?.currentBalanceMinor ?? 0,
      enforceBalance,
    });
    if (!check.valid) {
      setError(check.error);
      return;
    }

    setSaving(true);
    try {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`;
      await transferRepository.create({
        fromAccountId: fromId,
        toAccountId: toId,
        amountMinor: amtCheck.amountMinor,
        description,
        transferDate: `${dateStr.trim()}T${time}`,
      });
      setAmountStr('');
      setDescription('');
      invalidateData();
      Alert.alert('Transfer Complete', 'Funds moved between accounts without affecting income or expenses.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTransfer = async () => {
    if (!deleteTarget) return;
    await transferRepository.delete(deleteTarget.id);
    setDeleteTarget(null);
    invalidateData();
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Money Transfer" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AppHeader title="Money Transfer" subtitle="Move funds between your accounts" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {accounts.length < 2 ? (
          <EmptyState
            title="Need at least 2 accounts"
            message="Create a second account (like bKash, Nagad, or Bank) to transfer money between accounts."
            actionLabel="Add Account"
            onAction={() => router.push('/account/form')}
          />
        ) : (
          <Card style={{ gap: Spacing.md }}>
            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              From Account
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {accounts.map((acc) => {
                const selected = acc.id === fromId;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => {
                      setFromId(acc.id);
                      setError(undefined);
                    }}
                    style={[
                      styles.accChip,
                      {
                        backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text style={[Typography.caption, { color: selected ? palette.primaryDark : palette.text }]}>
                      {acc.name}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      {formatCurrency(acc.currentBalanceMinor, settings.currency)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <View style={styles.swapRow}>
              <Pressable
                onPress={swapAccounts}
                style={[styles.swapBtn, { backgroundColor: palette.surfaceMuted }]}>
                <ArrowDownUp size={16} color={palette.primary} />
                <Text style={[Typography.micro, { color: palette.primary }]}>Swap</Text>
              </Pressable>
            </View>

            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              To Account
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              {accounts.map((acc) => {
                const selected = acc.id === toId;
                const sameAsFrom = acc.id === fromId;
                return (
                  <Pressable
                    key={acc.id}
                    disabled={sameAsFrom}
                    onPress={() => {
                      setToId(acc.id);
                      setError(undefined);
                    }}
                    style={[
                      styles.accChip,
                      {
                        opacity: sameAsFrom ? 0.4 : 1,
                        backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text style={[Typography.caption, { color: selected ? palette.primaryDark : palette.text }]}>
                      {acc.name}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      {formatCurrency(acc.currentBalanceMinor, settings.currency)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <FormField
              label={`Transfer Amount (${currencyInfo.symbol})`}
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={amountStr}
              onChangeText={(t) => {
                setAmountStr(t);
                setError(undefined);
              }}
            />

            <FormField
              label="Transfer Date (YYYY-MM-DD)"
              value={dateStr}
              onChangeText={setDateStr}
            />

            <FormField
              label="Description (Optional)"
              placeholder="e.g. Cash in to bKash, Bank withdrawal"
              value={description}
              onChangeText={setDescription}
            />

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.caption, { color: palette.text }]}>
                  Validate Available Balance
                </Text>
                <Text style={[Typography.micro, { color: palette.textMuted }]}>
                  Prevents overdrawing the source account
                </Text>
              </View>
              <Switch
                value={enforceBalance}
                onValueChange={setEnforceBalance}
                trackColor={{ true: palette.primary }}
              />
            </View>

            {error ? (
              <Text style={[Typography.caption, { color: palette.expense }]}>{error}</Text>
            ) : null}

            <PrimaryButton
              title="Complete Transfer"
              loading={saving}
              onPress={handleTransfer}
            />
          </Card>
        )}

        <Card style={{ gap: Spacing.md }}>
          <Text style={[Typography.h3, { color: palette.text }]}>Recent Transfers</Text>
          {transfers.length === 0 ? (
            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              No transfers recorded yet. Transfers never count as income or expenses.
            </Text>
          ) : (
            transfers.map((tr) => (
              <View
                key={tr.id}
                style={[styles.transferRow, { borderBottomColor: palette.borderSubtle }]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={styles.transferTitle}>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>
                      {tr.fromAccountName}
                    </Text>
                    <ArrowRight size={14} color={palette.textMuted} />
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>
                      {tr.toAccountName}
                    </Text>
                  </View>
                  <Text style={[Typography.micro, { color: palette.textSecondary }]}>
                    {formatDisplayDate(tr.transferDate, settings.dateFormat)}
                    {tr.description ? ` • ${tr.description}` : ''}
                  </Text>
                </View>
                <Text style={[Typography.bodyBold, { color: palette.info }]}>
                  {formatCurrency(tr.amountMinor, settings.currency)}
                </Text>
                <Pressable onPress={() => setDeleteTarget(tr)} hitSlop={8}>
                  <Trash2 size={16} color={palette.expense} />
                </Pressable>
              </View>
            ))
          )}
        </Card>
      </ScrollView>

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title="Reverse Transfer?"
        message="Deleting this transfer will restore the amount to the source account and deduct it from the destination account."
        confirmLabel="Reverse"
        destructive
        onConfirm={handleDeleteTransfer}
        onCancel={() => setDeleteTarget(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  chipsRow: {
    gap: Spacing.sm,
  },
  accChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
  swapRow: {
    alignItems: 'center',
  },
  swapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  transferRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  transferTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
});
