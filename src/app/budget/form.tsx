import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import {
  AppHeader,
  Card,
  ConfirmModal,
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { getCurrencyInfo } from '@/constants/currencies';
import { useApp } from '@/context/AppContext';
import { budgetRepository } from '@/database/repositories/budgetRepository';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { BudgetPeriodType, Category } from '@/types';
import { formatMinorToEditableDecimal } from '@/utils/currency';
import { validateAmountInput, validateRequiredText } from '@/utils/validation';

const THRESHOLD_OPTIONS = [50, 75, 90, 100];

export default function BudgetFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { palette, settings, invalidateData } = useApp();
  const currencyInfo = getCurrencyInfo(settings.currency);
  const isEdit = Boolean(id);

  const [name, setName] = useState('');
  const [periodType, setPeriodType] = useState<BudgetPeriodType>('monthly');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [amountStr, setAmountStr] = useState('');
  const [carryForward, setCarryForward] = useState(false);
  const [alertThresholds, setAlertThresholds] = useState<number[]>([50, 75, 90, 100]);
  const [isActive, setIsActive] = useState(true);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [cats, existing] = await Promise.all([
        categoryRepository.getAll('expense'),
        id ? budgetRepository.getById(id) : Promise.resolve(null),
      ]);
      if (!mounted) return;
      setCategories(cats);
      if (existing) {
        setName(existing.name);
        setPeriodType(existing.periodType);
        setCategoryId(existing.categoryId);
        setAmountStr(
          formatMinorToEditableDecimal(existing.amountMinor, currencyInfo.minorDigits),
        );
        setCarryForward(existing.carryForward);
        setAlertThresholds(existing.alertThresholds);
        setIsActive(existing.isActive);
      }
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [id, currencyInfo.minorDigits]);

  const toggleThreshold = (t: number) => {
    setAlertThresholds((prev) =>
      prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t].sort((a, b) => a - b),
    );
  };

  const handleSave = async () => {
    const nextErrors: typeof errors = {};
    const nameCheck = validateRequiredText(name, 'Budget name', 1, 60);
    if (!nameCheck.valid) nextErrors.name = nameCheck.error;

    const amtCheck = validateAmountInput(amountStr, settings.currency, { allowZero: false });
    if (!amtCheck.valid || amtCheck.amountMinor === undefined) {
      nextErrors.amount = amtCheck.error;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      if (isEdit && id) {
        await budgetRepository.update(id, {
          name,
          categoryId,
          periodType,
          amountMinor: amtCheck.amountMinor!,
          carryForward,
          alertThresholds,
          isActive,
        });
      } else {
        await budgetRepository.create({
          name,
          categoryId,
          periodType,
          amountMinor: amtCheck.amountMinor!,
          carryForward,
          alertThresholds,
        });
      }
      invalidateData({ checkBudgets: true });
      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save budget.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    await budgetRepository.delete(id);
    setConfirmDelete(false);
    invalidateData();
    router.replace('/(tabs)/budgets');
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title={isEdit ? 'Edit Budget' : 'New Budget'} />
        <LoadingView />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AppHeader
        title={isEdit ? 'Edit Budget' : 'Create Budget'}
        rightElement={
          isEdit ? (
            <Pressable
              onPress={() => setConfirmDelete(true)}
              style={[styles.delBtn, { backgroundColor: palette.expenseSoft }]}>
              <Trash2 size={18} color={palette.expense} />
            </Pressable>
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Card>
          <FormField
            label="Budget Name"
            placeholder="e.g. Monthly Groceries, Overall Monthly"
            value={name}
            onChangeText={(t) => {
              setName(t);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
            error={errors.name}
          />
          <FormField
            label={`Spending Limit (${currencyInfo.symbol})`}
            placeholder="10000"
            keyboardType="decimal-pad"
            value={amountStr}
            onChangeText={(t) => {
              setAmountStr(t);
              setErrors((e) => ({ ...e, amount: undefined }));
            }}
            error={errors.amount}
          />

          <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 8 }]}>
            Budget Period
          </Text>
          <View style={styles.chipsWrap}>
            {(['weekly', 'monthly', 'yearly'] as const).map((p) => {
              const selected = periodType === p;
              return (
                <Pressable
                  key={p}
                  onPress={() => setPeriodType(p)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text style={[Typography.caption, { color: selected ? palette.primaryDark : palette.text }]}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card style={{ gap: Spacing.sm }}>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            Scope (Overall or Category-Specific)
          </Text>
          <View style={styles.chipsWrap}>
            <Pressable
              onPress={() => {
                setCategoryId(null);
                if (!name.trim()) setName('Overall Budget');
              }}
              style={[
                styles.chip,
                {
                  backgroundColor: categoryId === null ? palette.primarySoft : palette.surfaceMuted,
                  borderColor: categoryId === null ? palette.primary : palette.border,
                },
              ]}>
              <Text style={[Typography.caption, { color: categoryId === null ? palette.primaryDark : palette.text }]}>
                All Expense Categories
              </Text>
            </Pressable>
            {categories.map((c) => {
              const selected = categoryId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setCategoryId(c.id);
                    if (!name.trim()) setName(`${c.name} Budget`);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text style={[Typography.caption, { color: selected ? palette.primaryDark : palette.text }]}>
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            Spending Limit Alert Thresholds
          </Text>
          <View style={styles.chipsWrap}>
            {THRESHOLD_OPTIONS.map((t) => {
              const active = alertThresholds.includes(t);
              return (
                <Pressable
                  key={t}
                  onPress={() => toggleThreshold(t)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? palette.primarySoft : palette.surfaceMuted,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text style={[Typography.caption, { color: active ? palette.primaryDark : palette.text }]}>
                    {t}%
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[Typography.bodyBold, { color: palette.text }]}>
                Carry-Forward Unused Budget
              </Text>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Add unspent remainder from the previous period
              </Text>
            </View>
            <Switch
              value={carryForward}
              onValueChange={setCarryForward}
              trackColor={{ true: palette.primary }}
            />
          </View>

          {isEdit ? (
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.bodyBold, { color: palette.text }]}>
                  Active Budget
                </Text>
                <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                  Pause alerts without deleting history
                </Text>
              </View>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ true: palette.primary }}
              />
            </View>
          ) : null}
        </Card>

        <PrimaryButton
          title={isEdit ? 'Save Budget' : 'Create Budget'}
          loading={saving}
          onPress={handleSave}
        />
      </ScrollView>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Budget?"
        message="This budget and its alert history will be deleted. Your transactions will remain untouched."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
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
  delBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
});
