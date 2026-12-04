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
import { ACCOUNT_PRESETS, COLOR_PALETTE_OPTIONS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Account, AccountType } from '@/types';
import { formatMinorToEditableDecimal } from '@/utils/currency';
import { validateAmountInput, validateRequiredText } from '@/utils/validation';

const ACCOUNT_ICONS = ['Banknote', 'Smartphone', 'Landmark', 'Wallet', 'CreditCard', 'PiggyBank', 'Building2'];

export default function AccountFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { palette, settings, invalidateData } = useApp();
  const currencyInfo = getCurrencyInfo(settings.currency);
  const isEdit = Boolean(id);

  const [existing, setExisting] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('');
  const [type, setType] = useState<AccountType>('cash');
  const [icon, setIcon] = useState('Banknote');
  const [color, setColor] = useState('#65A30D');
  const [openingBalanceStr, setOpeningBalanceStr] = useState('0');
  const [includeInTotal, setIncludeInTotal] = useState(true);
  const [isActive, setIsActive] = useState(true);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; balance?: string }>({});

  useEffect(() => {
    if (!id) return;
    accountRepository
      .getById(id)
      .then((acc) => {
        if (acc) {
          setExisting(acc);
          setName(acc.name);
          setProvider(acc.provider);
          setType(acc.type);
          setIcon(acc.icon);
          setColor(acc.color);
          setOpeningBalanceStr(
            formatMinorToEditableDecimal(acc.openingBalanceMinor, currencyInfo.minorDigits),
          );
          setIncludeInTotal(acc.includeInTotal);
          setIsActive(acc.isActive);
        }
      })
      .finally(() => setLoading(false));
  }, [id, currencyInfo.minorDigits]);

  const applyPreset = (key: string) => {
    const p = ACCOUNT_PRESETS.find((x) => x.key === key);
    if (!p) return;
    setName(p.name);
    setProvider(p.provider);
    setType(p.type);
    setIcon(p.icon);
    setColor(p.color);
    setErrors({});
  };

  const handleSave = async () => {
    const nextErrors: typeof errors = {};
    const nameCheck = validateRequiredText(name, 'Account name', 1, 50);
    if (!nameCheck.valid) nextErrors.name = nameCheck.error;

    const balCheck = validateAmountInput(openingBalanceStr || '0', settings.currency, {
      allowZero: true,
    });
    if (!balCheck.valid || balCheck.amountMinor === undefined) {
      nextErrors.balance = balCheck.error;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setSaving(true);
    try {
      if (isEdit && existing) {
        await accountRepository.update(existing.id, {
          name,
          provider,
          type,
          icon,
          color,
          openingBalanceMinor: balCheck.amountMinor!,
          includeInTotal,
          isActive,
        });
      } else {
        await accountRepository.create({
          name,
          provider,
          type,
          icon,
          color,
          openingBalanceMinor: balCheck.amountMinor!,
          currency: settings.currency,
          includeInTotal,
        });
      }
      invalidateData();
      router.back();
    } catch (err) {
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to save account.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    setConfirmDelete(false);
    const res = await accountRepository.deleteSafe(existing.id);
    if (!res.deleted) {
      Alert.alert('Cannot Delete Account', res.reason ?? 'Account cannot be deleted.');
      return;
    }
    invalidateData();
    router.replace('/(tabs)/accounts');
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title="Edit Account" />
        <LoadingView />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AppHeader
        title={isEdit ? 'Edit Account' : 'New Account'}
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
        {!isEdit && (
          <Card style={{ gap: Spacing.sm }}>
            <Text style={[Typography.caption, { color: palette.textSecondary }]}>
              Quick Presets (Bangladesh & Standard)
            </Text>
            <View style={styles.presetsWrap}>
              {ACCOUNT_PRESETS.map((p) => (
                <Pressable
                  key={p.key}
                  onPress={() => applyPreset(p.key)}
                  style={[styles.presetChip, { backgroundColor: palette.surfaceMuted }]}>
                  <View style={[styles.dot, { backgroundColor: p.color }]} />
                  <Text style={[Typography.caption, { color: palette.text }]}>{p.name}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        )}

        <Card>
          <View style={styles.previewRow}>
            <IconBadge name={icon} color={color} size={26} containerSize={54} />
            <View style={{ flex: 1 }}>
              <Text style={[Typography.h3, { color: palette.text }]}>
                {name || 'Account Name'}
              </Text>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                {provider || type.replace('_', ' ')}
              </Text>
            </View>
          </View>

          <FormField
            label="Account Name"
            placeholder="e.g. bKash Personal, DBBL Savings"
            value={name}
            onChangeText={(t) => {
              setName(t);
              setErrors((e) => ({ ...e, name: undefined }));
            }}
            error={errors.name}
          />

          <FormField
            label="Provider / Label (Optional)"
            placeholder="e.g. bKash, Nagad, Rocket, City Bank"
            value={provider}
            onChangeText={setProvider}
          />

          <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 6 }]}>
            Account Type
          </Text>
          <View style={styles.presetsWrap}>
            {(['cash', 'mobile_banking', 'bank', 'custom'] as const).map((t) => {
              const selected = type === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setType(t)}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                      borderColor: selected ? palette.primary : palette.border,
                    },
                  ]}>
                  <Text style={[Typography.caption, { color: selected ? palette.primaryDark : palette.text }]}>
                    {t.replace('_', ' ').toUpperCase()}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={{ marginTop: Spacing.md }}>
            <FormField
              label={`Opening Balance (${currencyInfo.symbol})`}
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={openingBalanceStr}
              onChangeText={(t) => {
                setOpeningBalanceStr(t);
                setErrors((e) => ({ ...e, balance: undefined }));
              }}
              error={errors.balance}
            />
          </View>
        </Card>

        <Card style={{ gap: Spacing.md }}>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>Icon</Text>
          <View style={styles.presetsWrap}>
            {ACCOUNT_ICONS.map((ic) => {
              const selected = icon === ic;
              return (
                <Pressable
                  key={ic}
                  onPress={() => setIcon(ic)}
                  style={[
                    styles.iconOption,
                    {
                      borderColor: selected ? palette.primary : palette.border,
                      backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                    },
                  ]}>
                  <IconBadge name={ic} color={color} size={18} containerSize={32} />
                </Pressable>
              );
            })}
          </View>

          <Text style={[Typography.caption, { color: palette.textSecondary }]}>Color</Text>
          <View style={styles.presetsWrap}>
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

        <Card style={{ gap: Spacing.md }}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={[Typography.bodyBold, { color: palette.text }]}>
                Include in Total Balance
              </Text>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Count this account in dashboard net balance
              </Text>
            </View>
            <Switch
              value={includeInTotal}
              onValueChange={setIncludeInTotal}
              trackColor={{ true: palette.primary }}
            />
          </View>

          {isEdit ? (
            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={[Typography.bodyBold, { color: palette.text }]}>
                  Active Account
                </Text>
                <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                  Archive inactive accounts instead of deleting history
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
          title={isEdit ? 'Save Account' : 'Create Account'}
          loading={saving}
          onPress={handleSave}
        />
      </ScrollView>

      <ConfirmModal
        visible={confirmDelete}
        title="Delete Account?"
        message="Accounts with existing transactions or transfers cannot be deleted to preserve your financial ledger. Accounts with no records will be permanently removed."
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
  presetsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  iconOption: {
    padding: 5,
    borderRadius: Radii.md,
    borderWidth: 1.5,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
});
