import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { InteractiveBarChart } from '@/components/charts/InteractiveBarChart';
import { InteractiveLineChart } from '@/components/charts/InteractiveLineChart';
import { InteractivePieChart } from '@/components/charts/InteractivePieChart';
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
import { analyticsService, ComprehensiveReport } from '@/services/analyticsService';
import { exportService } from '@/services/exportService';
import { Radii, Spacing, Typography } from '@/theme/tokens';
import { Account, SpendingPredictionSummary, WeeklyOverviewResult } from '@/types';
import { formatCurrency } from '@/utils/currency';
import {
  addDays,
  formatDisplayDate,
  getLastNDaysRange,
  getMonthRange,
  getYearRange,
  parseLocalDate,
  todayDateString,
} from '@/utils/date';
import { validateDate } from '@/utils/validation';

type ReportTab = 'overview' | 'weekly' | 'predictions';
type ReportRangeMode =
  | 'daily'
  | 'weekly'
  | 'last_30_days'
  | 'monthly'
  | 'yearly'
  | 'custom';

const REPORT_RANGES: { key: ReportRangeMode; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'last_30_days', label: 'Last 30 Days' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
  { key: 'custom', label: 'Custom' },
];

export default function ReportsScreen() {
  const params = useLocalSearchParams<{ accountId?: string }>();
  const { palette, settings, dataVersion } = useApp();
  const [activeTab, setActiveTab] = useState<ReportTab>('overview');
  const [rangeMode, setRangeMode] = useState<ReportRangeMode>('monthly');
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    params.accountId ?? null,
  );
  const [accounts, setAccounts] = useState<Account[]>([]);

  const today = todayDateString();
  const [customStart, setCustomStart] = useState(addDays(today, -30));
  const [customEnd, setCustomEnd] = useState(today);
  const [weekRefDate, setWeekRefDate] = useState(today);

  const [report, setReport] = useState<ComprehensiveReport | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyOverviewResult | null>(null);
  const [predictions, setPredictions] = useState<SpendingPredictionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const selectedAccount = selectedAccountId
    ? accounts.find((a) => a.id === selectedAccountId) ?? null
    : null;

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const accs = await accountRepository.getAll(true);
        const selectedAccount = selectedAccountId
          ? accs.find((a) => a.id === selectedAccountId) ?? null
          : null;
        const effectiveAccountId = selectedAccount?.id ?? null;

        const dt = parseLocalDate(today);
        let startDate = today;
        let endDate = today;
        let title = 'Daily Expense Report';
        let groupBy: 'day' | 'month' = 'day';

        if (rangeMode === 'daily') {
          startDate = today;
          endDate = today;
          title = 'Daily Expense Report';
        } else if (rangeMode === 'weekly') {
          const wk = await analyticsService.getWeeklyOverview(
            today,
            settings.firstDayOfWeek,
            effectiveAccountId,
          );
          startDate = wk.weekStart;
          endDate = wk.weekEnd;
          title = 'Weekly Expense Report';
        } else if (rangeMode === 'last_30_days') {
          const last30 = getLastNDaysRange(30, today);
          startDate = last30.start;
          endDate = last30.end;
          title = 'Last 30 Days Report';
        } else if (rangeMode === 'monthly') {
          const mo = getMonthRange(dt.getFullYear(), dt.getMonth());
          startDate = mo.start;
          endDate = mo.end;
          title = 'Monthly Financial Report';
        } else if (rangeMode === 'yearly') {
          const yr = getYearRange(dt.getFullYear());
          startDate = yr.start;
          endDate = yr.end;
          title = `Yearly Financial Report (${dt.getFullYear()})`;
          groupBy = 'month';
        } else {
          const v1 = validateDate(customStart);
          const v2 = validateDate(customEnd);
          startDate = v1.valid ? customStart : addDays(today, -30);
          endDate = v2.valid ? customEnd : today;
          title = 'Custom Range Report';
        }

        const reportTitle = selectedAccount ? `${title} — ${selectedAccount.name}` : title;

        const [rep, wkOverview, preds] = await Promise.all([
          analyticsService.generateReport({
            title: reportTitle,
            startDate,
            endDate,
            accountId: effectiveAccountId,
            groupBy,
          }),
          analyticsService.getWeeklyOverview(
            weekRefDate,
            settings.firstDayOfWeek,
            effectiveAccountId,
          ),
          analyticsService.getSpendingPredictions(
            settings.firstDayOfWeek,
            effectiveAccountId,
          ),
        ]);
        if (!active) return;
        setAccounts(accs);
        setReport(rep);
        setWeeklyData(wkOverview);
        setPredictions(preds);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [
    rangeMode,
    selectedAccountId,
    customStart,
    customEnd,
    weekRefDate,
    settings.firstDayOfWeek,
    today,
    dataVersion,
    reloadTick,
  ]);

  const handleExportPdf = async () => {
    if (!report) return;
    setExporting(true);
    try {
      await exportService.exportReportPdf({
        report,
        currencyCode: settings.currency,
        dateFormat: settings.dateFormat,
        userName: settings.profileName,
      });
    } catch (err) {
      Alert.alert('Export Error', err instanceof Error ? err.message : 'Failed to export PDF.');
    } finally {
      setExporting(false);
    }
  };

  const handleExportCsv = async () => {
    if (!report) return;
    setExporting(true);
    try {
      await exportService.exportReportSummaryCsv(
        report,
        settings.currency,
        settings.dateFormat,
      );
    } catch (err) {
      Alert.alert('Export Error', err instanceof Error ? err.message : 'Failed to export CSV.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <ScreenContainer>
      <AppHeader
        title="Reports & Analytics"
        rightElement={
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <Pressable
              disabled={exporting || !report}
              onPress={handleExportCsv}
              style={[styles.iconBtn, { backgroundColor: palette.surfaceMuted }]}>
              <FileSpreadsheet size={18} color={palette.text} />
            </Pressable>
            <Pressable
              disabled={exporting || !report}
              onPress={handleExportPdf}
              style={[styles.iconBtn, { backgroundColor: palette.primarySoft }]}>
              <FileText size={18} color={palette.primaryDark} />
            </Pressable>
          </View>
        }
      />

      {/* Module Tabs */}
      <View style={[styles.tabStrip, { backgroundColor: palette.surfaceMuted }]}>
        {([
          { key: 'overview', label: 'Analytics' },
          { key: 'weekly', label: 'Weekly Calc' },
          { key: 'predictions', label: 'Predictions' },
        ] as const).map((t) => {
          const active = activeTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[styles.tabBtn, active && { backgroundColor: palette.surface }]}>
              <Text
                style={[
                  Typography.caption,
                  { color: active ? palette.text : palette.textSecondary },
                ]}>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Account-wise Filter Strip */}
      {accounts.length > 0 && (
        <View style={styles.accountFilterWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.accountChipsRow}>
            <Pressable
              onPress={() => setSelectedAccountId(null)}
              style={[
                styles.accountChip,
                {
                  backgroundColor:
                    selectedAccountId === null ? palette.primarySoft : palette.surface,
                  borderColor:
                    selectedAccountId === null ? palette.primary : palette.border,
                },
              ]}>
              <Text
                style={[
                  Typography.caption,
                  {
                    color:
                      selectedAccountId === null ? palette.primaryDark : palette.textSecondary,
                  },
                ]}>
                All Accounts
              </Text>
            </Pressable>
            {accounts.map((acc) => {
              const active = selectedAccountId === acc.id;
              return (
                <Pressable
                  key={acc.id}
                  onPress={() => setSelectedAccountId(active ? null : acc.id)}
                  style={[
                    styles.accountChip,
                    {
                      backgroundColor: active ? palette.primarySoft : palette.surface,
                      borderColor: active ? palette.primary : palette.border,
                    },
                  ]}>
                  <View style={[styles.dot, { backgroundColor: acc.color }]} />
                  <Text
                    style={[
                      Typography.caption,
                      { color: active ? palette.primaryDark : palette.textSecondary },
                    ]}>
                    {acc.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {loading && !report ? (
        <LoadingView />
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {activeTab === 'overview' && report && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
                {REPORT_RANGES.map((m) => {
                  const active = rangeMode === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => setRangeMode(m.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? palette.primary : palette.surface,
                          borderColor: active ? palette.primary : palette.border,
                        },
                      ]}>
                      <Text
                        style={[
                          Typography.caption,
                          { color: active ? palette.primaryText : palette.textSecondary },
                        ]}>
                        {m.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {rangeMode === 'custom' && (
                <Card>
                  <View style={{ flexDirection: 'row', gap: Spacing.md }}>
                    <View style={{ flex: 1 }}>
                      <FormField
                        label="Start (YYYY-MM-DD)"
                        value={customStart}
                        onChangeText={setCustomStart}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <FormField
                        label="End (YYYY-MM-DD)"
                        value={customEnd}
                        onChangeText={setCustomEnd}
                      />
                    </View>
                  </View>
                  <PrimaryButton
                    title="Apply Custom Range"
                    onPress={() => {
                      setLoading(true);
                      setReloadTick((t) => t + 1);
                    }}
                  />
                </Card>
              )}

              {/* Financial Summary KPIs */}
              <Card style={{ gap: Spacing.md }}>
                <Text style={[Typography.caption, { color: palette.textSecondary }]}>
                  {report.title} ({formatDisplayDate(report.startDate, settings.dateFormat)} –{' '}
                  {formatDisplayDate(report.endDate, settings.dateFormat)})
                </Text>

                <View style={styles.kpiGrid}>
                  <View style={[styles.kpiBox, { backgroundColor: palette.incomeSoft }]}>
                    <Text style={[Typography.micro, { color: palette.income }]}>Income</Text>
                    <Text style={[Typography.h3, { color: palette.income }]}>
                      {formatCurrency(report.totalIncomeMinor, settings.currency)}
                    </Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: palette.expenseSoft }]}>
                    <Text style={[Typography.micro, { color: palette.expense }]}>Expenses</Text>
                    <Text style={[Typography.h3, { color: palette.expense }]}>
                      {formatCurrency(report.totalExpenseMinor, settings.currency)}
                    </Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: palette.surfaceMuted }]}>
                    <Text style={[Typography.micro, { color: palette.textSecondary }]}>Net Savings</Text>
                    <Text
                      style={[
                        Typography.h3,
                        { color: report.netSavingsMinor >= 0 ? palette.income : palette.expense },
                      ]}>
                      {formatCurrency(report.netSavingsMinor, settings.currency)}
                    </Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: palette.surfaceMuted }]}>
                    <Text style={[Typography.micro, { color: palette.textSecondary }]}>Avg Daily Spend</Text>
                    <Text style={[Typography.h3, { color: palette.text }]}>
                      {formatCurrency(report.averageDailySpendingMinor, settings.currency)}
                    </Text>
                  </View>
                </View>

                {report.monthOverMonthChangePercent !== null && (
                  <View style={styles.insightBanner}>
                    {report.monthOverMonthChangePercent <= 0 ? (
                      <TrendingDown size={16} color={palette.income} />
                    ) : (
                      <TrendingUp size={16} color={palette.expense} />
                    )}
                    <Text style={[Typography.caption, { color: palette.textSecondary, flex: 1 }]}>
                      Spending is{' '}
                      <Text style={{ fontWeight: '700', color: palette.text }}>
                        {Math.abs(report.monthOverMonthChangePercent)}%{' '}
                        {report.monthOverMonthChangePercent <= 0 ? 'lower' : 'higher'}
                      </Text>{' '}
                      than the preceding period (
                      {formatCurrency(report.previousPeriodExpenseMinor, settings.currency)}).
                    </Text>
                  </View>
                )}
              </Card>

              {/* Charts */}
              <Card>
                <Text style={[Typography.h3, { color: palette.text, marginBottom: Spacing.md }]}>
                  Category-Wise Expense Breakdown
                </Text>
                <InteractivePieChart
                  data={report.categoryBreakdown}
                  currency={settings.currency}
                  onSelectCategory={(c) => router.push(`/categories/${c.categoryId}`)}
                />
              </Card>

              <Card>
                <Text style={[Typography.h3, { color: palette.text, marginBottom: Spacing.md }]}>
                  Income vs Expense Comparison
                </Text>
                <InteractiveBarChart data={report.timeSeries} currency={settings.currency} />
              </Card>

              <Card>
                <Text style={[Typography.h3, { color: palette.text, marginBottom: Spacing.md }]}>
                  Expense Trend
                </Text>
                <InteractiveLineChart
                  data={report.timeSeries.map((pt) => ({
                    label: pt.label,
                    amountMinor: pt.expenseMinor,
                    subtitle: pt.label,
                  }))}
                  currency={settings.currency}
                />
              </Card>

              {/* Insights & Biggest Transactions */}
              <Card style={{ gap: Spacing.sm }}>
                <Text style={[Typography.h3, { color: palette.text }]}>
                  Financial Insights & Largest Expenses
                </Text>
                {report.highestCategory ? (
                  <Text style={[Typography.body, { color: palette.textSecondary }]}>
                    Highest spending category:{' '}
                    <Text style={{ fontWeight: '700', color: palette.text }}>
                      {report.highestCategory.categoryName}
                    </Text>{' '}
                    ({formatCurrency(report.highestCategory.totalMinor, settings.currency)},{' '}
                    {report.highestCategory.percentage}%)
                  </Text>
                ) : null}

                {report.biggestTransactions.length === 0 ? (
                  <Text style={[Typography.caption, { color: palette.textMuted }]}>
                    No expense transactions recorded in this period.
                  </Text>
                ) : (
                  report.biggestTransactions.map((tx) => (
                    <Pressable
                      key={tx.id}
                      onPress={() => router.push(`/transaction/${tx.id}`)}
                      style={[styles.bigTxRow, { borderBottomColor: palette.borderSubtle }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[Typography.bodyBold, { color: palette.text }]}>
                          {tx.categoryName}
                        </Text>
                        <Text style={[Typography.micro, { color: palette.textMuted }]}>
                          {formatDisplayDate(tx.transactionDate, settings.dateFormat)}
                          {tx.description ? ` • ${tx.description}` : ''}
                        </Text>
                      </View>
                      <Text style={[Typography.bodyBold, { color: palette.expense }]}>
                        -{formatCurrency(tx.amountMinor, settings.currency)}
                      </Text>
                    </Pressable>
                  ))
                )}
              </Card>
            </>
          )}

          {activeTab === 'weekly' && weeklyData && (
            <>
              {/* Week Navigation */}
              <Card>
                <View style={styles.weekNav}>
                  <Pressable
                    onPress={() => setWeekRefDate(addDays(weeklyData.weekStart, -7))}
                    style={[styles.navArrow, { backgroundColor: palette.surfaceMuted }]}>
                    <ChevronLeft size={20} color={palette.text} />
                  </Pressable>
                  <View style={{ alignItems: 'center' }}>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>
                      {formatDisplayDate(weeklyData.weekStart, settings.dateFormat)} –{' '}
                      {formatDisplayDate(weeklyData.weekEnd, settings.dateFormat)}
                    </Text>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>
                      {selectedAccount
                        ? `7-Day Week • ${selectedAccount.name}`
                        : '7-Day Week • Respects your configured week start'}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setWeekRefDate(addDays(weeklyData.weekStart, 7))}
                    style={[styles.navArrow, { backgroundColor: palette.surfaceMuted }]}>
                    <ChevronRight size={20} color={palette.text} />
                  </Pressable>
                </View>
              </Card>

              {/* Actual Weekly Totals */}
              <Card style={{ gap: Spacing.md }}>
                <Text style={[Typography.h3, { color: palette.text }]}>
                  Actual Weekly Totals
                </Text>
                <View style={styles.kpiGrid}>
                  <View style={[styles.kpiBox, { backgroundColor: palette.incomeSoft }]}>
                    <Text style={[Typography.micro, { color: palette.income }]}>Weekly Income</Text>
                    <Text style={[Typography.h3, { color: palette.income }]}>
                      {formatCurrency(weeklyData.weeklyIncomeMinor, settings.currency)}
                    </Text>
                  </View>
                  <View style={[styles.kpiBox, { backgroundColor: palette.expenseSoft }]}>
                    <Text style={[Typography.micro, { color: palette.expense }]}>Weekly Expenses</Text>
                    <Text style={[Typography.h3, { color: palette.expense }]}>
                      {formatCurrency(weeklyData.weeklyExpensesMinor, settings.currency)}
                    </Text>
                  </View>
                </View>
                <View style={[styles.kpiBox, { backgroundColor: palette.primarySoft }]}>
                  <Text style={[Typography.micro, { color: palette.primaryDark }]}>
                    Weekly Savings (Income - Expenses)
                  </Text>
                  <Text
                    style={[
                      Typography.h2,
                      {
                        color:
                          weeklyData.weeklySavingsMinor >= 0
                            ? palette.primaryDark
                            : palette.expense,
                      },
                    ]}>
                    {formatCurrency(weeklyData.weeklySavingsMinor, settings.currency)}
                  </Text>
                </View>
              </Card>

              {/* Per-Day Averages */}
              <Card style={{ gap: Spacing.md }}>
                <View>
                  <Text style={[Typography.h3, { color: palette.text }]}>
                    Per-Day Averages (Estimates)
                  </Text>
                  <Text style={[Typography.micro, { color: palette.textMuted }]}>
                    Calculated by dividing actual weekly totals across {weeklyData.daysInWeek} days
                  </Text>
                </View>
                <View style={styles.avgRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>Avg Daily In</Text>
                    <Text style={[Typography.bodyBold, { color: palette.income }]}>
                      {formatCurrency(weeklyData.avgDailyIncomeMinor, settings.currency)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>Avg Daily Out</Text>
                    <Text style={[Typography.bodyBold, { color: palette.expense }]}>
                      {formatCurrency(weeklyData.avgDailyExpensesMinor, settings.currency)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.micro, { color: palette.textMuted }]}>Avg Daily Net</Text>
                    <Text style={[Typography.bodyBold, { color: palette.text }]}>
                      {formatCurrency(weeklyData.avgDailySavingsMinor, settings.currency)}
                    </Text>
                  </View>
                </View>
              </Card>

              {/* Actual Day-by-Day Breakdown */}
              <Card style={{ gap: Spacing.sm }}>
                <Text style={[Typography.h3, { color: palette.text, marginBottom: 4 }]}>
                  Day-by-Day Actual Breakdown
                </Text>
                {weeklyData.dailyBreakdown.map((day) => (
                  <View
                    key={day.date}
                    style={[styles.dayRow, { borderBottomColor: palette.borderSubtle }]}>
                    <View style={{ width: 95 }}>
                      <Text style={[Typography.bodyBold, { color: palette.text }]}>
                        {day.dayLabel}
                      </Text>
                      <Text style={[Typography.micro, { color: palette.textMuted }]}>
                        {formatDisplayDate(day.date, settings.dateFormat)}
                      </Text>
                    </View>
                    <Text style={[Typography.caption, { color: palette.income, flex: 1 }]}>
                      +{formatCurrency(day.incomeMinor, settings.currency, { omitDecimalsIfWhole: true })}
                    </Text>
                    <Text style={[Typography.caption, { color: palette.expense, flex: 1 }]}>
                      -{formatCurrency(day.expenseMinor, settings.currency, { omitDecimalsIfWhole: true })}
                    </Text>
                    <Text
                      style={[
                        Typography.bodyBold,
                        {
                          color: day.netMinor >= 0 ? palette.text : palette.expense,
                          textAlign: 'right',
                        },
                      ]}>
                      {formatCurrency(day.netMinor, settings.currency, { omitDecimalsIfWhole: true })}
                    </Text>
                  </View>
                ))}
              </Card>
            </>
          )}

          {activeTab === 'predictions' && predictions && (
            <>
              <Card style={{ gap: Spacing.sm, backgroundColor: palette.primarySoft }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={18} color={palette.primaryDark} />
                  <Text style={[Typography.h3, { color: palette.primaryDark }]}>
                    {selectedAccount
                      ? `Statistical Spending Forecast — ${selectedAccount.name}`
                      : 'Statistical Spending Forecast'}
                  </Text>
                </View>
                <Text style={[Typography.caption, { color: palette.primaryDark }]}>
                  Predictions use transparent historical monthly averages blended with your
                  current-month daily spending pace. Figures below are estimates, not guarantees.
                </Text>
              </Card>

              {!predictions.hasSufficientData ? (
                <EmptyState
                  title="Insufficient Historical Data"
                  message={
                    predictions.reasonIfInsufficient ??
                    'Record expenses across multiple days or months to unlock spending predictions.'
                  }
                />
              ) : (
                <>
                  <Card style={{ gap: Spacing.md }}>
                    <View style={styles.kpiGrid}>
                      <View style={[styles.kpiBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[Typography.micro, { color: palette.textMuted }]}>
                          Predicted Month Total
                        </Text>
                        <Text style={[Typography.h3, { color: palette.expense }]}>
                          {formatCurrency(predictions.predictedMonthTotalMinor, settings.currency)}
                        </Text>
                      </View>
                      <View style={[styles.kpiBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[Typography.micro, { color: palette.textMuted }]}>
                          Actual Month-to-Date
                        </Text>
                        <Text style={[Typography.h3, { color: palette.text }]}>
                          {formatCurrency(predictions.currentMonthActualMinor, settings.currency)}
                        </Text>
                      </View>
                      <View style={[styles.kpiBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[Typography.micro, { color: palette.textMuted }]}>
                          Historical Avg ({predictions.monthsAnalyzed}M)
                        </Text>
                        <Text style={[Typography.h3, { color: palette.text }]}>
                          {formatCurrency(predictions.historicalMonthlyAvgMinor, settings.currency)}
                        </Text>
                      </View>
                      <View style={[styles.kpiBox, { backgroundColor: palette.surfaceMuted }]}>
                        <Text style={[Typography.micro, { color: palette.textMuted }]}>
                          Daily Pace Avg
                        </Text>
                        <Text style={[Typography.h3, { color: palette.text }]}>
                          {formatCurrency(predictions.extrapolatedDailyAvgMinor, settings.currency)}
                        </Text>
                      </View>
                    </View>

                    {predictions.activeMonthlyBudgetMinor !== null &&
                      predictions.predictedVsBudgetMinor !== null && (
                        <View
                          style={[
                            styles.budgetCompare,
                            {
                              backgroundColor:
                                predictions.predictedVsBudgetMinor >= 0
                                  ? palette.incomeSoft
                                  : palette.expenseSoft,
                            },
                          ]}>
                          <Text
                            style={[
                              Typography.caption,
                              {
                                color:
                                  predictions.predictedVsBudgetMinor >= 0
                                    ? palette.income
                                    : palette.expense,
                              },
                            ]}>
                            {predictions.predictedVsBudgetMinor >= 0
                              ? `Estimated to stay ${formatCurrency(predictions.predictedVsBudgetMinor, settings.currency)} under your monthly budget.`
                              : `Warning: Predicted spending may exceed your monthly budget by ${formatCurrency(Math.abs(predictions.predictedVsBudgetMinor), settings.currency)}.`}
                          </Text>
                        </View>
                      )}
                  </Card>

                  <Card style={{ gap: Spacing.md }}>
                    <Text style={[Typography.h3, { color: palette.text }]}>
                      Top Predicted Categories
                    </Text>
                    {predictions.highSpendingCategories.map((cat) => (
                      <View
                        key={cat.categoryId}
                        style={[styles.predRow, { borderBottomColor: palette.borderSubtle }]}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <View style={[styles.dot, { backgroundColor: cat.categoryColor }]} />
                            <Text style={[Typography.bodyBold, { color: palette.text }]}>
                              {cat.categoryName}
                            </Text>
                            {cat.isLikelyOverBudget && (
                              <View style={[styles.warnPill, { backgroundColor: palette.expenseSoft }]}>
                                <Text style={[Typography.micro, { color: palette.expense }]}>
                                  Over Budget Risk
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text style={[Typography.micro, { color: palette.textMuted }]}>
                            Actual: {formatCurrency(cat.currentMonthActualMinor, settings.currency)} •
                            Hist Avg: {formatCurrency(cat.historicalAvgMinor, settings.currency)}
                          </Text>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <Text style={[Typography.bodyBold, { color: palette.text }]}>
                            ~{formatCurrency(cat.predictedMonthMinor, settings.currency)}
                          </Text>
                          {cat.trendPercent !== 0 && (
                            <Text
                              style={[
                                Typography.micro,
                                {
                                  color:
                                    cat.trendPercent > 0 ? palette.expense : palette.income,
                                },
                              ]}>
                              {cat.trendPercent > 0 ? '+' : ''}
                              {cat.trendPercent}%
                            </Text>
                          )}
                        </View>
                      </View>
                    ))}
                  </Card>
                </>
              )}
            </>
          )}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabStrip: {
    flexDirection: 'row',
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    padding: 4,
    borderRadius: Radii.lg,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: Radii.md,
  },
  scroll: {
    padding: Spacing.lg,
    gap: Spacing.lg,
    paddingBottom: 40,
  },
  chipsRow: {
    gap: Spacing.sm,
  },
  accountFilterWrap: {
    marginTop: Spacing.sm,
  },
  accountChipsRow: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  accountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  kpiBox: {
    width: '48%',
    padding: Spacing.md,
    borderRadius: Radii.lg,
    gap: 2,
  },
  insightBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  bigTxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  weekNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navArrow: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avgRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    gap: 6,
  },
  budgetCompare: {
    padding: Spacing.md,
    borderRadius: Radii.md,
  },
  predRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: Spacing.md,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  warnPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
});
