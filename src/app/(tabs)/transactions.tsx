import { router, useLocalSearchParams } from 'expo-router';
import {
  ArrowUpDown,
  Filter,
  Search,
  X,
} from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { TransactionRow } from '@/components/cards/TransactionRow';
import {
  EmptyState,
  FormField,
  LoadingView,
  PrimaryButton,
  ScreenContainer,
} from '@/components/common/Primitives';
import { PAYMENT_METHODS } from '@/constants/defaults';
import { useApp } from '@/context/AppContext';
import { accountRepository } from '@/database/repositories/accountRepository';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import {
  Account,
  Category,
  PaymentMethod,
  Transaction,
  TransactionSortBy,
  TransactionType,
} from '@/types';
import { formatCurrency, parseDecimalToMinorUnits } from '@/utils/currency';
import { addDays, getMonthRange, parseLocalDate, todayDateString } from '@/utils/date';

const SORT_OPTIONS: { key: TransactionSortBy; label: string }[] = [
  { key: 'newest', label: 'Newest First' },
  { key: 'oldest', label: 'Oldest First' },
  { key: 'highest_amount', label: 'Highest Amount' },
  { key: 'lowest_amount', label: 'Lowest Amount' },
];

const PAGE_SIZE = 40;

export default function TransactionsScreen() {
  const params = useLocalSearchParams<{ type?: string; categoryId?: string }>();
  const { palette, settings, dataVersion } = useApp();

  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>(
    params.type === 'income' || params.type === 'expense' ? params.type : 'all',
  );
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<TransactionSortBy>('newest');

  const [categoryId, setCategoryId] = useState<string | null>(params.categoryId ?? null);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [minAmountStr, setMinAmountStr] = useState('');
  const [maxAmountStr, setMaxAmountStr] = useState('');

  const [showFilters, setShowFilters] = useState(false);
  const [showSort, setShowSort] = useState(false);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);

  const [prevRouteParams, setPrevRouteParams] = useState({
    type: params.type,
    categoryId: params.categoryId,
  });
  if (
    params.type !== prevRouteParams.type ||
    params.categoryId !== prevRouteParams.categoryId
  ) {
    setPrevRouteParams({ type: params.type, categoryId: params.categoryId });
    if (params.type === 'income' || params.type === 'expense') {
      setTypeFilter(params.type);
    }
    if (params.categoryId) {
      setCategoryId(params.categoryId);
    }
  }

  useEffect(() => {
    let active = true;
    (async () => {
      const [accs, cats] = await Promise.all([
        accountRepository.getAll(true),
        categoryRepository.getAll(),
      ]);
      if (!active) return;
      setAccounts(accs);
      setCategories(cats);
    })();
    return () => {
      active = false;
    };
  }, [dataVersion]);

  useEffect(() => {
    let active = true;
    (async () => {
      const minMinor = minAmountStr.trim()
        ? parseDecimalToMinorUnits(minAmountStr)
        : null;
      const maxMinor = maxAmountStr.trim()
        ? parseDecimalToMinorUnits(maxAmountStr)
        : null;

      const list = await transactionRepository.query({
        type: typeFilter,
        search,
        categoryId,
        accountId,
        paymentMethod,
        startDate: startDate.trim() || null,
        endDate: endDate.trim() || null,
        minAmountMinor: minMinor,
        maxAmountMinor: maxMinor,
        sortBy,
        limit,
      });
      if (!active) return;
      setTransactions(list);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [
    typeFilter,
    search,
    categoryId,
    accountId,
    paymentMethod,
    startDate,
    endDate,
    minAmountStr,
    maxAmountStr,
    sortBy,
    limit,
    dataVersion,
  ]);

  const totals = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const t of transactions) {
      if (t.type === 'income') inc += t.amountMinor;
      else exp += t.amountMinor;
    }
    return { inc, exp };
  }, [transactions]);

  const activeFilterCount = [
    categoryId,
    accountId,
    paymentMethod,
    startDate.trim(),
    endDate.trim(),
    minAmountStr.trim(),
    maxAmountStr.trim(),
  ].filter(Boolean).length;

  const clearAllFilters = () => {
    setCategoryId(null);
    setAccountId(null);
    setPaymentMethod(null);
    setStartDate('');
    setEndDate('');
    setMinAmountStr('');
    setMaxAmountStr('');
  };

  const applyDatePreset = (preset: 'today' | '30d' | 'month' | 'clear') => {
    const today = todayDateString();
    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === '30d') {
      setStartDate(addDays(today, -30));
      setEndDate(today);
    } else if (preset === 'month') {
      const dt = parseLocalDate(today);
      const mr = getMonthRange(dt.getFullYear(), dt.getMonth());
      setStartDate(mr.start);
      setEndDate(mr.end);
    } else {
      setStartDate('');
      setEndDate('');
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.topArea}>
        <View style={styles.titleBar}>
          <Text style={[Typography.h1, { color: palette.text }]}>Transactions</Text>
          <View style={styles.toolBtns}>
            <Pressable
              onPress={() => setShowSort(true)}
              style={[styles.toolBtn, { backgroundColor: palette.surfaceMuted }]}>
              <ArrowUpDown size={17} color={palette.text} />
            </Pressable>
            <Pressable
              onPress={() => setShowFilters(true)}
              style={[
                styles.toolBtn,
                {
                  backgroundColor:
                    activeFilterCount > 0 ? palette.primarySoft : palette.surfaceMuted,
                },
              ]}>
              <Filter
                size={17}
                color={activeFilterCount > 0 ? palette.primaryDark : palette.text}
              />
              {activeFilterCount > 0 ? (
                <Text style={[Typography.micro, { color: palette.primaryDark }]}>
                  {activeFilterCount}
                </Text>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Segmented Type Control */}
        <View style={[styles.segmentBar, { backgroundColor: palette.surfaceMuted }]}>
          {(['all', 'expense', 'income'] as const).map((t) => {
            const active = typeFilter === t;
            const label = t === 'all' ? 'All' : t === 'expense' ? 'Expenses' : 'Income';
            return (
              <Pressable
                key={t}
                onPress={() => setTypeFilter(t)}
                style={[
                  styles.segmentBtn,
                  active && { backgroundColor: palette.surface },
                ]}>
                <Text
                  style={[
                    Typography.caption,
                    { color: active ? palette.text : palette.textSecondary },
                  ]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Search Input */}
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}>
          <Search size={17} color={palette.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search notes, category, account, source..."
            placeholderTextColor={palette.textMuted}
            style={[styles.searchInput, { color: palette.text }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <X size={16} color={palette.textMuted} />
            </Pressable>
          )}
        </View>

        {/* Summary Strip */}
        <View style={[styles.summaryStrip, { backgroundColor: palette.surface, borderColor: palette.borderSubtle }]}>
          <Text style={[Typography.caption, { color: palette.income }]}>
            In: {formatCurrency(totals.inc, settings.currency)}
          </Text>
          <Text style={[Typography.caption, { color: palette.expense }]}>
            Out: {formatCurrency(totals.exp, settings.currency)}
          </Text>
          <Text style={[Typography.caption, { color: palette.textSecondary }]}>
            {transactions.length} shown
          </Text>
        </View>
      </View>

      {loading ? (
        <LoadingView />
      ) : (
        <FlatList
          data={transactions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={{ backgroundColor: palette.surface, borderRadius: Radii.lg, marginBottom: 8 }}>
              <TransactionRow
                transaction={item}
                onPress={() => router.push(`/transaction/${item.id}`)}
              />
            </View>
          )}
          ListEmptyComponent={
            <EmptyState
              title="No matching transactions"
              message={
                activeFilterCount > 0 || search
                  ? 'Try clearing your search or active filters.'
                  : 'Tap the + button to add your first expense or income.'
              }
              actionLabel={
                activeFilterCount > 0 || search ? 'Reset Filters' : 'Add Transaction'
              }
              onAction={() => {
                if (activeFilterCount > 0 || search) {
                  setSearch('');
                  clearAllFilters();
                } else {
                  router.push('/transaction/add');
                }
              }}
            />
          }
          ListFooterComponent={
            transactions.length >= limit ? (
              <PrimaryButton
                title="Load More"
                variant="secondary"
                onPress={() => setLimit((l) => l + PAGE_SIZE)}
                style={{ marginTop: Spacing.md }}
              />
            ) : undefined
          }
        />
      )}

      {/* Sort Modal */}
      <Modal visible={showSort} transparent animationType="fade" onRequestClose={() => setShowSort(false)}>
        <Pressable style={[styles.modalOverlay, { backgroundColor: palette.overlay }]} onPress={() => setShowSort(false)}>
          <View style={[styles.modalCard, { backgroundColor: palette.surface }]}>
            <Text style={[Typography.h3, { color: palette.text, marginBottom: Spacing.md }]}>
              Sort Transactions
            </Text>
            {SORT_OPTIONS.map((opt) => {
              const selected = sortBy === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    setSortBy(opt.key);
                    setShowSort(false);
                  }}
                  style={[
                    styles.sortRow,
                    selected && { backgroundColor: palette.primarySoft },
                  ]}>
                  <Text
                    style={[
                      Typography.bodyMedium,
                      { color: selected ? palette.primaryDark : palette.text },
                    ]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      {/* Filter Modal */}
      <Modal visible={showFilters} transparent animationType="slide" onRequestClose={() => setShowFilters(false)}>
        <View style={[styles.modalOverlay, { backgroundColor: palette.overlay, justifyContent: 'flex-end' }]}>
          <View style={[styles.filterSheet, { backgroundColor: palette.surface }]}>
            <View style={styles.sheetHeader}>
              <Text style={[Typography.h2, { color: palette.text }]}>Filter Transactions</Text>
              <Pressable onPress={() => setShowFilters(false)}>
                <X size={22} color={palette.textSecondary} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: Spacing.md, paddingBottom: 24 }}>
              <Text style={[Typography.caption, { color: palette.textSecondary }]}>Quick Date Presets</Text>
              <View style={styles.chipsWrap}>
                {[
                  { id: 'today', label: 'Today' },
                  { id: 'month', label: 'This Month' },
                  { id: '30d', label: 'Last 30 Days' },
                  { id: 'clear', label: 'Any Date' },
                ].map((p) => (
                  <Pressable
                    key={p.id}
                    onPress={() => applyDatePreset(p.id as 'today' | 'month' | '30d' | 'clear')}
                    style={[styles.chip, { backgroundColor: palette.surfaceMuted }]}>
                    <Text style={[Typography.caption, { color: palette.text }]}>{p.label}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                <View style={{ flex: 1 }}>
                  <FormField
                    label="Start Date (YYYY-MM-DD)"
                    placeholder="2026-11-01"
                    value={startDate}
                    onChangeText={setStartDate}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField
                    label="End Date (YYYY-MM-DD)"
                    placeholder="2026-11-30"
                    value={endDate}
                    onChangeText={setEndDate}
                  />
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                <View style={{ flex: 1 }}>
                  <FormField
                    label="Min Amount"
                    placeholder="0"
                    keyboardType="decimal-pad"
                    value={minAmountStr}
                    onChangeText={setMinAmountStr}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <FormField
                    label="Max Amount"
                    placeholder="Any"
                    keyboardType="decimal-pad"
                    value={maxAmountStr}
                    onChangeText={setMaxAmountStr}
                  />
                </View>
              </View>

              <Text style={[Typography.caption, { color: palette.textSecondary }]}>Account</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => setAccountId(null)}
                  style={[
                    styles.chip,
                    { backgroundColor: accountId === null ? palette.primarySoft : palette.surfaceMuted },
                  ]}>
                  <Text style={[Typography.caption, { color: accountId === null ? palette.primaryDark : palette.text }]}>
                    All Accounts
                  </Text>
                </Pressable>
                {accounts.map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => setAccountId(accountId === a.id ? null : a.id)}
                    style={[
                      styles.chip,
                      { backgroundColor: accountId === a.id ? palette.primarySoft : palette.surfaceMuted },
                    ]}>
                    <Text style={[Typography.caption, { color: accountId === a.id ? palette.primaryDark : palette.text }]}>
                      {a.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[Typography.caption, { color: palette.textSecondary }]}>Category</Text>
              <View style={styles.chipsWrap}>
                <Pressable
                  onPress={() => setCategoryId(null)}
                  style={[
                    styles.chip,
                    { backgroundColor: categoryId === null ? palette.primarySoft : palette.surfaceMuted },
                  ]}>
                  <Text style={[Typography.caption, { color: categoryId === null ? palette.primaryDark : palette.text }]}>
                    All Categories
                  </Text>
                </Pressable>
                {categories.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setCategoryId(categoryId === c.id ? null : c.id)}
                    style={[
                      styles.chip,
                      { backgroundColor: categoryId === c.id ? palette.primarySoft : palette.surfaceMuted },
                    ]}>
                    <Text style={[Typography.caption, { color: categoryId === c.id ? palette.primaryDark : palette.text }]}>
                      {c.name}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={[Typography.caption, { color: palette.textSecondary }]}>Payment Method</Text>
              <View style={styles.chipsWrap}>
                {PAYMENT_METHODS.map((pm) => (
                  <Pressable
                    key={pm.value}
                    onPress={() => setPaymentMethod(paymentMethod === pm.value ? null : pm.value)}
                    style={[
                      styles.chip,
                      { backgroundColor: paymentMethod === pm.value ? palette.primarySoft : palette.surfaceMuted },
                    ]}>
                    <Text style={[Typography.caption, { color: paymentMethod === pm.value ? palette.primaryDark : palette.text }]}>
                      {pm.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: Spacing.md, paddingTop: Spacing.sm }}>
              <PrimaryButton
                title="Reset"
                variant="secondary"
                onPress={clearAllFilters}
                style={{ flex: 1 }}
              />
              <PrimaryButton
                title="Apply Filters"
                onPress={() => setShowFilters(false)}
                style={{ flex: 2 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  topArea: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  titleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  toolBtns: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: Radii.md,
  },
  segmentBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: Radii.lg,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radii.md,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: 1,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  summaryStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  listContent: {
    padding: Spacing.lg,
    paddingBottom: 100,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  modalCard: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    gap: 4,
  },
  sortRow: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: Radii.md,
  },
  filterSheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    padding: Spacing.xl,
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
  },
});
