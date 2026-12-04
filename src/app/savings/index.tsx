import { router } from 'expo-router';
import { CheckCircle2, Plus, Shield } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
import {
  AppHeader,
  Card,
  EmptyState,
  LoadingView,
  ScreenContainer,
} from '@/components/common/Primitives';
import { useApp } from '@/context/AppContext';
import { savingsRepository } from '@/database/repositories/savingsRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { SavingsGoal } from '@/types';
import { calculateGoalProgress } from '@/utils/calculations';
import { formatCurrency } from '@/utils/currency';
import { formatDisplayDate } from '@/utils/date';

export default function SavingsGoalsScreen() {
  const { palette, settings, dataVersion } = useApp();
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const list = await savingsRepository.getAllGoals();
      if (!active) return;
      setGoals(list);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  const totalSaved = goals.reduce((s, g) => s + g.currentAmountMinor, 0);
  const totalTarget = goals.reduce((s, g) => s + g.targetAmountMinor, 0);

  return (
    <ScreenContainer>
      <AppHeader
        title="Savings Goals"
        rightElement={
          <Pressable
            onPress={() => router.push('/savings/form')}
            style={[styles.addBtn, { backgroundColor: palette.primary }]}>
            <Plus size={16} color={palette.primaryText} />
            <Text style={[Typography.caption, { color: palette.primaryText }]}>New Goal</Text>
          </Pressable>
        }
      />

      {loading ? (
        <LoadingView />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {goals.length > 0 && (
            <Card style={{ backgroundColor: palette.primaryDark }}>
              <Text style={[Typography.caption, { color: '#ECFCCB' }]}>
                Total Saved Across Goals
              </Text>
              <Text style={[Typography.hero, { color: '#FFFFFF', marginTop: 4 }]}>
                {formatCurrency(totalSaved, settings.currency)}
              </Text>
              <Text style={[Typography.micro, { color: '#D9F99D', marginTop: 4 }]}>
                Combined Target: {formatCurrency(totalTarget, settings.currency)} •{' '}
                {goals.filter((g) => g.isCompleted).length}/{goals.length} completed
              </Text>
            </Card>
          )}

          {goals.length === 0 ? (
            <EmptyState
              title="No savings goals yet"
              message="Build an emergency fund or save for upcoming milestones with contribution tracking."
              actionLabel="Create Savings Goal"
              onAction={() => router.push('/savings/form')}
            />
          ) : (
            goals.map((g) => {
              const prog = calculateGoalProgress(g);
              return (
                <Card key={g.id} onPress={() => router.push(`/savings/${g.id}`)}>
                  <View style={styles.goalHeader}>
                    <IconBadge
                      name={g.icon}
                      color={g.color}
                      size={22}
                      containerSize={44}
                    />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Text style={[Typography.bodyBold, { color: palette.text }]}>
                          {g.name}
                        </Text>
                        {g.isEmergencyFund && (
                          <View style={[styles.tag, { backgroundColor: palette.warningSoft }]}>
                            <Shield size={11} color={palette.warning} />
                            <Text style={[Typography.micro, { color: palette.warning }]}>
                              Emergency
                            </Text>
                          </View>
                        )}
                        {prog.isCompleted && (
                          <View style={[styles.tag, { backgroundColor: palette.incomeSoft }]}>
                            <CheckCircle2 size={11} color={palette.income} />
                            <Text style={[Typography.micro, { color: palette.income }]}>
                              {prog.isOverfunded ? 'Overfunded' : 'Completed'}
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text style={[Typography.micro, { color: palette.textMuted }]}>
                        {g.targetDate
                          ? `Target: ${formatDisplayDate(g.targetDate, settings.dateFormat)}`
                          : 'No target date'}
                      </Text>
                    </View>
                    <Text style={[Typography.h3, { color: g.color }]}>
                      {prog.progressPercent.toFixed(0)}%
                    </Text>
                  </View>

                  <View style={[styles.track, { backgroundColor: palette.surfaceMuted }]}>
                    <View
                      style={[
                        styles.fill,
                        {
                          width: `${Math.min(100, prog.progressPercent)}%`,
                          backgroundColor: g.color,
                        },
                      ]}
                    />
                  </View>

                  <View style={styles.footerRow}>
                    <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                      Saved:{' '}
                      <Text style={{ color: palette.text, fontWeight: '700' }}>
                        {formatCurrency(g.currentAmountMinor, settings.currency)}
                      </Text>{' '}
                      / {formatCurrency(g.targetAmountMinor, settings.currency)}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      Left: {formatCurrency(prog.remainingMinor, settings.currency)}
                    </Text>
                  </View>
                </Card>
              );
            })
          )}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  goalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  track: {
    height: 9,
    borderRadius: 5,
    overflow: 'hidden',
    marginTop: Spacing.md,
    marginBottom: Spacing.sm,
  },
  fill: {
    height: '100%',
    borderRadius: 5,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
