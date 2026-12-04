import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, Edit3 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import {
  AppHeader,
  Card,
  EmptyState,
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { savingsRepository } from '@/database/repositories/savingsRepository';
import { settingsRepository } from '@/database/repositories/settingsRepository';
import { notificationService } from '@/services/notificationService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import {
  Account,
  SavingsContribution,
  SavingsContributionType,
  SavingsGoal,
} from '@/types';
import { calculateGoalProgress } from '@/utils/calculations';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDate, formatDisplayDateTime } from '@/utils/date';
import { validateAmountInput } from '@/utils/validation';

export default function SavingsGoalDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, settings, dataVersion, invalidateData } = useApp();

  const [goal, setGoal] = useState<SavingsGoal | null>(null);
  const [contributions, setContributions] = useState<SavingsContribution[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  // Contribution Modal
  const [modalType, setModalType] = useState<SavingsContributionType | null>(null);
  const [amountStr, setAmountStr] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [modalError, setModalError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    (async () => {
      const [g, contribs, accs] = await Promise.all([
        savingsRepository.getGoalById(id),
        savingsRepository.getContributions(id),
        accountRepository.getAll(false),
      ]);
      if (!active) return;
      setGoal(g);
      setContributions(contribs);
      setAccounts(accs);
      if (accs.length > 0 && selectedAccountId === null) {
        setSelectedAccountId(accs[0].id);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [id, selectedAccountId, dataVersion]);

  const handleSubmitContribution = async () => {
    if (!goal || !modalType) return;
    const check = validateAmountInput(amountStr, settings.currency, { allowZero: false });
    if (!check.valid || check.amountMinor === undefined) {
      setModalError(check.error);
      return;
    }

    if (modalType === 'withdrawal' && check.amountMinor > goal.currentAmountMinor) {
      setModalError('Cannot withdraw more than the current saved amount.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await savingsRepository.recordContribution({
        goalId: goal.id,
        accountId: selectedAccountId,
        type: modalType,
        amountMinor: check.amountMinor,
        note,
      });
      setModalType(null);
      setAmountStr('');
      setNote('');
      setModalError(undefined);
      invalidateData();

      if (res.justCompleted) {
        const ns = await settingsRepository.getNotificationSettings();
        const enabled = ns.find((s) => s.type === 'savings_goals')?.enabled ?? true;
        if (enabled) {
          notificationService
            .sendImmediateAlert(
              'Savings Goal Completed!',
              `Congratulations! You reached your savings target for "${res.goal.name}".`,
              { goalId: res.goal.id },
            )
            .catch(() => {});
        }
        Alert.alert('Goal Completed!', `You reached your target for "${res.goal.name}"!`);
      }
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Transaction failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Savings Goal" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  if (!goal) {
    return (
      <ScreenContainer>
        <AppHeader title="Savings Goal" />
        <EmptyState
          title="Goal not found"
          message="This savings goal may have been removed."
          actionLabel="Back"
          onAction={() => router.back()}
        />
      </ScreenContainer>
    );
  }

  const prog = calculateGoalProgress(goal);

  return (
    <ScreenContainer>
      <AppHeader
        title={goal.name}
        subtitle={
          goal.targetDate
            ? `Target: ${formatDisplayDate(goal.targetDate, settings.dateFormat)}`
            : 'Savings Reserve'
        }
        rightElement={
          <Pressable
            onPress={() => router.push(`/savings/form?id=${goal.id}`)}
            style={[styles.editBtn, { backgroundColor: palette.surfaceMuted }]}>
            <Edit3 size={18} color={palette.text} />
          </Pressable>
        }
      />

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: Spacing.md }}>
          <View style={styles.heroTop}>
            <IconBadge name={goal.icon} color={goal.color} size={26} containerSize={52} />
            <View style={{ flex: 1 }}>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Current Saved
              </Text>
              <Text style={[Typography.hero, { color: palette.text }]}>
                {formatCurrency(goal.currentAmountMinor, settings.currency)}
              </Text>
            </View>
            <Text style={[Typography.h2, { color: goal.color }]}>
              {prog.progressPercent.toFixed(1)}%
            </Text>
          </View>

          <View style={[styles.track, { backgroundColor: palette.surfaceMuted }]}>
            <View
              style={[
                styles.fill,
                {
                  width: `${Math.min(100, prog.progressPercent)}%`,
                  backgroundColor: goal.color,
                },
              ]}
            />
          </View>

          <View style={styles.rowBetween}>
            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              Target: {formatCurrency(goal.targetAmountMinor, settings.currency)}
            </Text>
            <Text style={[Typography.caption, { color: palette.primary }]}>
              Remaining: {formatCurrency(prog.remainingMinor, settings.currency)}
            </Text>
          </View>

          <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xs }}>
            <PrimaryButton
              title="Add Money"
              icon={<ArrowDownLeft size={16} color={palette.primaryText} />}
              onPress={() => {
                setModalError(undefined);
                setModalType('deposit');
              }}
              style={{ flex: 1 }}
            />
            <PrimaryButton
              title="Withdraw"
              variant="secondary"
              disabled={goal.currentAmountMinor <= 0}
              icon={<ArrowUpRight size={16} color={palette.text} />}
              onPress={() => {
                setModalError(undefined);
                setModalType('withdrawal');
              }}
              style={{ flex: 1 }}
            />
          </View>
        </Card>

        <Card style={{ gap: Spacing.sm }}>
          <Text style={[Typography.h3, { color: palette.text }]}>Contribution History</Text>
          <Text style={[Typography.micro, { color: palette.textMuted, marginBottom: 4 }]}>
            Savings deposits & withdrawals do not count as expenses or income.
          </Text>
          {contributions.length === 0 ? (
            <EmptyState
              title="No contributions yet"
              message="Add your first deposit to start building toward this goal."
            />
          ) : (
            contributions.map((c) => {
              const isDep = c.type === 'deposit';
              return (
                <View
                  key={c.id}
                  style={[styles.contribRow, { borderBottomColor: palette.borderSubtle }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>
                      {isDep ? 'Deposit' : 'Withdrawal'}
                      {c.accountName ? ` (${c.accountName})` : ' (External)'}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      {formatDisplayDateTime(c.contributionDate, settings.dateFormat)}
                      {c.note ? ` • ${c.note}` : ''}
                    </Text>
                  </View>
                  <Text
                    style={[
                      Typography.bodyBold,
                      { color: isDep ? palette.income : palette.expense },
                    ]}>
                    {isDep ? '+' : '-'}
                    {formatCurrency(c.amountMinor, settings.currency)}
                  </Text>
                </View>
              );
            })
          )}
        </Card>
      </ScrollView>

      {/* Deposit / Withdraw Modal */}
      <Modal
        visible={modalType !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setModalType(null)}>
        <View style={[styles.modalOverlay, { backgroundColor: palette.overlay }]}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[Typography.h2, { color: palette.text, marginBottom: Spacing.md }]}>
              {modalType === 'deposit' ? 'Add Money to Goal' : 'Withdraw from Goal'}
            </Text>

            <FormField
              label="Amount"
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={amountStr}
              onChangeText={(t) => {
                setAmountStr(t);
                setModalError(undefined);
              }}
              error={modalError}
            />

            <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 8 }]}>
              {modalType === 'deposit' ? 'Transfer From Account' : 'Return To Account'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
              <Pressable
                onPress={() => setSelectedAccountId(null)}
                style={[
                  styles.accChip,
                  {
                    backgroundColor:
                      selectedAccountId === null ? palette.primarySoft : palette.surfaceMuted,
                    borderColor:
                      selectedAccountId === null ? palette.primary : palette.border,
                  },
                ]}>
                <Text style={[Typography.caption, { color: palette.text }]}>
                  External / Cash Reserve
                </Text>
              </Pressable>
              {accounts.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => setSelectedAccountId(a.id)}
                  style={[
                    styles.accChip,
                    {
                      backgroundColor:
                        selectedAccountId === a.id ? palette.primarySoft : palette.surfaceMuted,
                      borderColor:
                        selectedAccountId === a.id ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text style={[Typography.caption, { color: palette.text }]}>
                    {a.name} ({formatCurrency(a.currentBalanceMinor, settings.currency, { omitDecimalsIfWhole: true })})
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={{ marginTop: Spacing.md }}>
              <FormField
                label="Note (Optional)"
                placeholder="Monthly savings transfer"
                value={note}
                onChangeText={setNote}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: Spacing.md }}>
              <PrimaryButton
                title="Cancel"
                variant="secondary"
                onPress={() => setModalType(null)}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title={modalType === 'deposit' ? 'Deposit' : 'Withdraw'}
                loading={submitting}
                onPress={handleSubmitContribution}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  track: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 5,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  contribRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    padding: Spacing.xl,
  },
  chipsRow: {
    gap: Spacing.sm,
  },
  accChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
});
