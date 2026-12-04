import { router } from 'expo-router';
import { Camera, Image as ImageIcon, Trash2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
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
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { getCurrencyInfo } from '@/constants/currencies';
import { PAYMENT_METHODS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { mediaService } from '@/services/mediaService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Account, Category, PaymentMethod, Transaction, TransactionType } from '@/types';
import { formatCurrency, formatMinorToEditableDecimal } from '@/utils/currency';
import {
  addDays,
  extractDatePart,
  extractTimePart,
  todayDateString,
} from '@/utils/date';
import { validateAmountInput, validateDate } from '@/utils/validation';

interface TransactionFormProps {
  mode: 'add' | 'edit';
  initialType?: TransactionType;
  initialAccountId?: string;
  existing?: Transaction | null;
}

export function TransactionForm({
  mode,
  initialType = 'expense',
  initialAccountId,
  existing,
}: TransactionFormProps) {
  const { palette, settings, invalidateData } = useApp();
  const currencyInfo = getCurrencyInfo(settings.currency);

  const [type, setType] = useState<TransactionType>(existing?.type ?? initialType);
  const [amountStr, setAmountStr] = useState(
    existing
      ? formatMinorToEditableDecimal(existing.amountMinor, currencyInfo.minorDigits)
      : '',
  );
  const [accountId, setAccountId] = useState(
    existing?.accountId ?? initialAccountId ?? '',
  );
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? '');
  const [dateStr, setDateStr] = useState(
    existing ? extractDatePart(existing.transactionDate) : todayDateString(),
  );
  const [timeStr, setTimeStr] = useState(
    existing
      ? extractTimePart(existing.transactionDate)
      : (() => {
          const now = new Date();
          return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        })(),
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    existing?.paymentMethod ?? 'cash',
  );
  const [source, setSource] = useState(existing?.source ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [receiptUri, setReceiptUri] = useState<string | null>(
    existing?.receiptUri ?? null,
  );

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<{
    amount?: string;
    account?: string;
    category?: string;
    date?: string;
  }>({});

  useEffect(() => {
    let mounted = true;
    (async () => {
      const [accs, cats] = await Promise.all([
        accountRepository.getAll(false),
        categoryRepository.getAll(),
      ]);
      if (!mounted) return;
      setAccounts(accs);
      setCategories(cats);

      if (!accountId && accs.length > 0) {
        setAccountId(accs[0].id);
      }
      setLoading(false);
    })();
    return () => {
      mounted = false;
    };
  }, [accountId]);

  const filteredCategories = categories.filter((c) => c.type === type);
  const effectiveCategoryId = filteredCategories.some((c) => c.id === categoryId)
    ? categoryId
    : (filteredCategories[0]?.id ?? '');

  const handlePickReceipt = async (sourceType: 'gallery' | 'camera') => {
    const res =
      sourceType === 'gallery'
        ? await mediaService.pickFromLibrary('receipts')
        : await mediaService.captureWithCamera('receipts');

    if (res.permissionDenied) {
      Alert.alert(
        'Permission Required',
        'Please grant media/camera permission in Android settings to attach receipt images.',
      );
      return;
    }
    if (res.uri) setReceiptUri(res.uri);
  };

  const handleSave = async () => {
    const nextErrors: typeof errors = {};
    const amtCheck = validateAmountInput(amountStr, settings.currency, {
      allowZero: false,
    });
    if (!amtCheck.valid || amtCheck.amountMinor === undefined) {
      nextErrors.amount = amtCheck.error;
    }
    if (!accountId) {
      nextErrors.account = 'Please select an account.';
    }
    if (!effectiveCategoryId) {
      nextErrors.category = 'Please select a category.';
    }
    const dateCheck = validateDate(dateStr);
    if (!dateCheck.valid) {
      nextErrors.date = dateCheck.error;
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const cleanTime = /^\d{2}:\d{2}$/.test(timeStr.trim()) ? timeStr.trim() : '12:00';
    const isoDateTime = `${dateStr.trim()}T${cleanTime}:00`;

    setSaving(true);
    try {
      if (mode === 'edit' && existing) {
        await transactionRepository.update(existing.id, {
          accountId,
          categoryId: effectiveCategoryId,
          type,
          amountMinor: amtCheck.amountMinor!,
          description,
          source,
          transactionDate: isoDateTime,
          paymentMethod,
          receiptUri,
        });
      } else {
        await transactionRepository.create({
          accountId,
          categoryId: effectiveCategoryId,
          type,
          amountMinor: amtCheck.amountMinor!,
          description,
          source,
          transactionDate: isoDateTime,
          paymentMethod,
          receiptUri,
        });
      }
      invalidateData({ checkBudgets: true });
      router.back();
    } catch (err) {
      Alert.alert(
        'Could Not Save',
        err instanceof Error ? err.message : 'An unexpected database error occurred.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <AppHeader title={mode === 'edit' ? 'Edit Transaction' : 'Add Transaction'} />
        <LoadingView />
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <AppHeader title={mode === 'edit' ? 'Edit Transaction' : 'Add Transaction'} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {/* Type Switch */}
          <View style={[styles.typeSwitch, { backgroundColor: palette.surfaceMuted }]}>
            {(['expense', 'income'] as const).map((t) => {
              const active = type === t;
              const bg = active
                ? t === 'expense'
                  ? palette.expense
                  : palette.income
                : 'transparent';
              return (
                <Pressable
                  key={t}
                  onPress={() => setType(t)}
                  style={[styles.typeBtn, { backgroundColor: bg }]}>
                  <Text
                    style={[
                      Typography.bodyBold,
                      { color: active ? '#FFFFFF' : palette.textSecondary },
                    ]}>
                    {t === 'expense' ? 'Expense' : 'Income'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Amount */}
          <Card>
            <FormField
              label={`Amount (${currencyInfo.symbol} ${currencyInfo.code})`}
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={amountStr}
              onChangeText={(t) => {
                setAmountStr(t);
                setErrors((e) => ({ ...e, amount: undefined }));
              }}
              error={errors.amount}
              style={{ fontSize: 24, fontWeight: '700' }}
            />

            {/* Account Picker */}
            <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 8 }]}>
              {type === 'income' ? 'Receiving Account' : 'Account Used'}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsScroll}>
              {accounts.map((acc) => {
                const selected = acc.id === accountId;
                return (
                  <Pressable
                    key={acc.id}
                    onPress={() => {
                      setAccountId(acc.id);
                      setErrors((e) => ({ ...e, account: undefined }));
                    }}
                    style={[
                      styles.accountChip,
                      {
                        backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <View style={[styles.dot, { backgroundColor: acc.color }]} />
                    <View>
                      <Text
                        style={[
                          Typography.caption,
                          { color: selected ? palette.primaryDark : palette.text },
                        ]}>
                        {acc.name}
                      </Text>
                      <Text style={[Typography.micro, { color: palette.textMuted }]}>
                        {formatCurrency(acc.currentBalanceMinor, settings.currency)}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            {errors.account ? (
              <Text style={[Typography.micro, { color: palette.expense, marginTop: 4 }]}>
                {errors.account}
              </Text>
            ) : null}
          </Card>

          {/* Category Grid */}
          <Card>
            <View style={styles.sectionHeader}>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                Category
              </Text>
              <Pressable onPress={() => router.push('/categories')}>
                <Text style={[Typography.caption, { color: palette.primary }]}>
                  Manage
                </Text>
              </Pressable>
            </View>
            <View style={styles.categoryGrid}>
              {filteredCategories.map((cat) => {
                const selected = cat.id === effectiveCategoryId;
                return (
                  <Pressable
                    key={cat.id}
                    onPress={() => {
                      setCategoryId(cat.id);
                      setErrors((e) => ({ ...e, category: undefined }));
                    }}
                    style={[
                      styles.catItem,
                      {
                        backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : 'transparent',
                      },
                    ]}>
                    <IconBadge
                      name={cat.icon}
                      color={cat.color}
                      size={18}
                      containerSize={36}
                    />
                    <Text
                      style={[
                        Typography.micro,
                        { color: selected ? palette.primaryDark : palette.text, textAlign: 'center' },
                      ]}
                      numberOfLines={2}>
                      {cat.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {errors.category ? (
              <Text style={[Typography.micro, { color: palette.expense, marginTop: 4 }]}>
                {errors.category}
              </Text>
            ) : null}
          </Card>

          {/* Date, Time & Payment Method */}
          <Card>
            <View style={styles.quickDatesRow}>
              <Pressable
                onPress={() => setDateStr(todayDateString())}
                style={[styles.miniPill, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[Typography.micro, { color: palette.text }]}>Today</Text>
              </Pressable>
              <Pressable
                onPress={() => setDateStr(addDays(todayDateString(), -1))}
                style={[styles.miniPill, { backgroundColor: palette.surfaceMuted }]}>
                <Text style={[Typography.micro, { color: palette.text }]}>Yesterday</Text>
              </Pressable>
            </View>

            <View style={{ flexDirection: 'row', gap: Spacing.md }}>
              <View style={{ flex: 1.3 }}>
                <FormField
                  label="Date (YYYY-MM-DD)"
                  value={dateStr}
                  onChangeText={(t) => {
                    setDateStr(t);
                    setErrors((e) => ({ ...e, date: undefined }));
                  }}
                  error={errors.date}
                  placeholder="2026-11-28"
                />
              </View>
              <View style={{ flex: 1 }}>
                <FormField
                  label="Time (HH:mm)"
                  value={timeStr}
                  onChangeText={setTimeStr}
                  placeholder="14:30"
                />
              </View>
            </View>

            <Text style={[Typography.caption, { color: palette.textSecondary, marginBottom: 8 }]}>
              Payment Method
            </Text>
            <View style={styles.chipsWrap}>
              {PAYMENT_METHODS.map((pm) => {
                const selected = pm.value === paymentMethod;
                return (
                  <Pressable
                    key={pm.value}
                    onPress={() => setPaymentMethod(pm.value)}
                    style={[
                      styles.pmChip,
                      {
                        backgroundColor: selected ? palette.primarySoft : palette.surfaceMuted,
                        borderColor: selected ? palette.primary : palette.border,
                      },
                    ]}>
                    <Text
                      style={[
                        Typography.caption,
                        { color: selected ? palette.primaryDark : palette.text },
                      ]}>
                      {pm.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Card>

          {/* Source / Description / Receipt */}
          <Card>
            {type === 'income' ? (
              <FormField
                label="Income Source (Optional)"
                placeholder="e.g. Company Payroll, Client Project"
                value={source}
                onChangeText={setSource}
              />
            ) : null}

            <FormField
              label="Description / Note (Optional)"
              placeholder="What was this transaction for?"
              multiline
              numberOfLines={2}
              value={description}
              onChangeText={setDescription}
            />

            {type === 'expense' ? (
              <View style={{ gap: Spacing.sm }}>
                <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                  Receipt Attachment (Optional)
                </Text>
                {receiptUri ? (
                  <View style={styles.receiptPreviewWrap}>
                    <Image source={{ uri: receiptUri }} style={styles.receiptImg} />
                    <Pressable
                      onPress={() => setReceiptUri(null)}
                      style={[styles.removeReceiptBtn, { backgroundColor: palette.expense }]}>
                      <Trash2 size={16} color="#FFFFFF" />
                    </Pressable>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                    <PrimaryButton
                      title="Gallery"
                      variant="secondary"
                      icon={<ImageIcon size={16} color={palette.text} />}
                      onPress={() => handlePickReceipt('gallery')}
                      style={{ flex: 1 }}
                    />
                    <PrimaryButton
                      title="Camera"
                      variant="secondary"
                      icon={<Camera size={16} color={palette.text} />}
                      onPress={() => handlePickReceipt('camera')}
                      style={{ flex: 1 }}
                    />
                  </View>
                )}
              </View>
            ) : null}
          </Card>

          <PrimaryButton
            title={mode === 'edit' ? 'Save Changes' : `Save ${type === 'income' ? 'Income' : 'Expense'}`}
            loading={saving}
            onPress={handleSave}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  typeSwitch: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.xl,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderRadius: Radii.lg,
  },
  chipsScroll: {
    gap: Spacing.sm,
    paddingBottom: 4,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  catItem: {
    width: '31%',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
    gap: 6,
  },
  quickDatesRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  miniPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  pmChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  receiptPreviewWrap: {
    position: 'relative',
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  receiptImg: {
    width: '100%',
    height: 180,
    borderRadius: Radii.lg,
  },
  removeReceiptBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
