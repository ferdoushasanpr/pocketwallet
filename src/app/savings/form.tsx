import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { IconBadge } from '@/components/common/IconBadge';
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
import { COLOR_PALETTE_OPTIONS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { savingsRepository } from '@/database/repositories/savingsRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { formatMinorToEditableDecimal } from '@/utils/currency';
import { validateAmountInput, validateDate, validateRequiredText } from '@/utils/validation';

const GOAL_ICONS = ['PiggyBank', 'Shield', 'Home', 'Plane', 'Car', 'GraduationCap', 'Laptop', 'Gift'];

export default function SavingsGoalFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { palette, settings, invalidateData } = useApp();
  const currencyInfo = getCurrencyInfo(settings.currency);
  const isEdit = Boolean(id);

  const [name, setName] = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [isEmergencyFund, setIsEmergencyFund] = useState(false);
  const [icon, setIcon] = useState('PiggyBank');
  const [color, setColor] = useState('#65A30D');

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; target?: string; date?: string }>({});

  useEffect(() => {
    if (!id) return;
    savingsRepository
      .getGoalById(id)
      .then((g) => {
        if (g) {
          setName(g.name);
          setTargetStr(
            formatMinorToEditableDecimal(g.targetAmountMinor, currencyInfo.minorDigits),
          );
          setTargetDate(g.targetDate ?? '');
          setIsEmergencyFund(g.isEmergencyFund);
          setIcon(g.icon);
          setColor(g.color);
        }
      })
      .finally(() => setLoading(false));
  }, [id, currencyInfo.minorDigits]);

  const handleSave = async () => {
    const nextErrors: typeof errors = {};
    const nameCheck = validateRequiredText(name, 'Goal name', 1, 60);
    if (!nameCheck.valid) nextErrors.name = nameCheck.error;

    const amtCheck = validateAmountInput(targetStr, settings.currency, { allowZero: false });
    if (!amtCheck.valid || amtCheck.amountMinor === undefined) {
      nextErrors.target = amtCheck.error;
    }

    if (targetDate.trim()) {
      const dateCheck = validateDate(targetDate, 'Target date');
      if (!dateCheck.valid) nextErrors.date = dateCheck.error;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      if (isEdit && id) {
        await savingsRepository.updateGoal(id, {
          name,
          targetAmountMinor: amtCheck.amountMinor!,
          targetDate: targetDate.trim() || null,
          isEmergencyFund,
          icon,
          color,
        });
      } else {
        await savingsRepository.createGoal({
          name,
          targetAmountMinor: amtCheck.amountMinor!,
          targetDate: targetDate.trim() || null,
          isEmergencyFund,
          icon,
          color,
        });
      }
      invalidateData();
      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save goal.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!id) return;
    await savingsRepository.deleteGoal(id);
    setConfirmDelete(false);
    invalidateData();
    router.replace('/savings');
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Edit Savings Goal" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AppHeader
        title={isEdit ? 'Edit Savings Goal' : 'New Savings Goal'}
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
            label="Goal Name"
            placeholder="e.g. Emergency Fund, New Laptop, Travel"
            value={name}
            onChangeText={(t) => {
              setName(t);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
            error={errors.name}
          />
          <FormField
            label={`Target Amount (${currencyInfo.symbol})`}
            placeholder="50000"
            keyboardType="decimal-pad"
            value={targetStr}
            onChangeText={(t) => {
              setTargetStr(t);
              setErrors((e) => ({ ...e, target: undefined }));
            }}
            error={errors.target}
          />
          <FormField
            label="Target Date (Optional, YYYY-MM-DD)"
            placeholder="2027-06-30"
            value={targetDate}
            onChangeText={(t) => {
              setTargetDate(t);
              setErrors((e) => ({ ...e, date: undefined }));
            }}
            error={errors.date}
          />

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[Typography.bodyBold, { color: palette.text }]}>
                Emergency Fund
              </Text>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Pin and highlight as a priority safety reserve
              </Text>
            </View>
            <Switch
              value={isEmergencyFund}
              onValueChange={setIsEmergencyFund}
              trackColor={{ true: palette.primary }}
            />
          </View>
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>Icon</Text>
          <View style={styles.wrapRow}>
            {GOAL_ICONS.map((ic) => (
              <Pressable
                key={ic}
                onPress={() => setIcon(ic)}
                style={[
                  styles.iconBox,
                  {
                    borderColor: icon === ic ? palette.primary : palette.border,
                    backgroundColor: icon === ic ? palette.primarySoft : palette.surfaceMuted,
                  },
                ]}>
                <IconBadge name={ic} color={color} size={18} containerSize={32} />
              </Pressable>
            ))}
          </View>

          <Text style={[Typography.caption, { color: palette.textSecondary }]}>Color</Text>
          <View style={styles.wrapRow}>
            {COLOR_PALETTE_OPTIONS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                style={[
                  styles.colorDot,
                  { backgroundColor: c },
                  color === c && { borderWidth: 3, borderColor: palette.text },
                ]}
              />
            ))}
          </View>
        </Card>

        <PrimaryButton
          title={isEdit ? 'Save Goal' : 'Create Goal'}
          loading={saving}
          onPress={handleSave}
        />
      </ScrollView>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Savings Goal?"
        message="This will remove the goal and its contribution history. Linked account balances will be restored automatically."
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  delBtn: {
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
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  iconBox: {
    padding: 5,
    borderRadius: Radii.md,
    borderWidth: 1.5,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
});
