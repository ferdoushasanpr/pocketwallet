import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildAccountsCsv,
  buildCsvString,
  buildReportPdfHtml,
  buildTransactionsCsv,
  escapeCsvCell,
} from '../src/services/exportService/formatters';
import type {
  Account,
  Budget,
  Category,
  Transaction,
} from '../src/types';
import {
  buildCategoryBreakdown,
  calculateAccountBalance,
  calculateBudgetProgress,
  calculateGoalProgress,
  calculateRemainingBudget,
  calculateSavings,
  calculateSpendingPredictions,
  calculateTotalBalance,
  calculateWeeklyOverview,
} from '../src/utils/calculations';
import {
  formatCurrency,
  formatMinorToEditableDecimal,
  parseDecimalToMinorUnits,
} from '../src/utils/currency';
import {
  formatDisplayDate,
  getBudgetPeriodRange,
  getLastNDaysRange,
  getPreviousBudgetPeriodRange,
  getWeekRange,
  isValidDateString,
} from '../src/utils/date';
import {
  validateAmountInput,
  validatePin,
  validateTransferInput,
} from '../src/utils/validation';

test('Currency minor-unit parsing avoids floating-point drift', () => {
  assert.equal(parseDecimalToMinorUnits('19.99'), 1999);
  assert.equal(parseDecimalToMinorUnits('0.1')! + parseDecimalToMinorUnits('0.2')!, 30);
  assert.equal(parseDecimalToMinorUnits('1,250.5'), 125050);
  assert.equal(parseDecimalToMinorUnits('.75'), 75);
  assert.equal(parseDecimalToMinorUnits('-42.05'), -4205);
  assert.equal(parseDecimalToMinorUnits('500', 0), 500); // JPY
  assert.equal(parseDecimalToMinorUnits(''), null);
  assert.equal(parseDecimalToMinorUnits('abc'), null);

  assert.equal(formatMinorToEditableDecimal(125050), '1250.5');
  assert.equal(formatMinorToEditableDecimal(10000), '100');
  assert.equal(formatCurrency(12500000, 'BDT'), '৳1,25,000.00');
  assert.equal(formatCurrency(-4550, 'USD'), '-$45.50');
  assert.equal(formatCurrency(1500, 'JPY'), '¥1,500');
});

test('Account balance and total balance calculations follow exact ledger formula', () => {
  const balance = calculateAccountBalance({
    openingBalanceMinor: 50000, // 500.00
    incomeMinor: 120000, // +1200.00
    expenseMinor: 35000, // -350.00
    incomingTransfersMinor: 20000, // +200.00
    outgoingTransfersMinor: 15000, // -150.00
    netSavingsAllocatedMinor: 10000, // -100.00 earmarked to savings goal
  });
  assert.equal(balance, 130000);

  const total = calculateTotalBalance([
    { currentBalanceMinor: 130000, isActive: true, includeInTotal: true },
    { currentBalanceMinor: 50000, isActive: true, includeInTotal: false },
    { currentBalanceMinor: 90000, isActive: false, includeInTotal: true },
  ]);
  assert.equal(total, 130000);
  assert.equal(calculateSavings(120000, 35000), 85000);
  assert.equal(calculateSavings(20000, 35000), -15000);
});

test('Budget progress handles normal, warning, exceeded, and carry-forward states', () => {
  const budget: Budget = {
    id: 'bdg_1',
    name: 'Food',
    categoryId: 'cat_exp_food',
    periodType: 'monthly',
    amountMinor: 100000, // 1000.00
    carryForward: true,
    alertThresholds: [50, 75, 90, 100],
    isActive: true,
    startDate: '2026-10-01',
    createdAt: '2026-10-01T00:00:00',
    updatedAt: '2026-10-01T00:00:00',
  };

  const normal = calculateBudgetProgress(
    budget,
    50000,
    0,
    '2026-11-01',
    '2026-11-30',
    'M:2026-11',
  );
  assert.equal(normal.status, 'normal');
  assert.equal(normal.usagePercent, 50);
  assert.equal(normal.remainingMinor, 50000);

  const warningWithCarry = calculateBudgetProgress(
    budget,
    90000,
    20000, // effective 1200.00 -> 900/1200 = 75%
    '2026-11-01',
    '2026-11-30',
    'M:2026-11',
  );
  assert.equal(warningWithCarry.effectiveBudgetMinor, 120000);
  assert.equal(warningWithCarry.usagePercent, 75);
  assert.equal(warningWithCarry.status, 'warning');

  const exceeded = calculateBudgetProgress(
    budget,
    115000,
    0,
    '2026-11-01',
    '2026-11-30',
    'M:2026-11',
  );
  assert.equal(exceeded.status, 'exceeded');
  assert.equal(exceeded.remainingMinor, -15000);
  assert.equal(calculateRemainingBudget(100000, 115000), -15000);
});

test('Savings goal progress handles completion and overfunding', () => {
  const half = calculateGoalProgress({
    targetAmountMinor: 100000,
    currentAmountMinor: 45000,
  });
  assert.equal(half.remainingMinor, 55000);
  assert.equal(half.progressPercent, 45);
  assert.equal(half.isCompleted, false);
  assert.equal(half.isOverfunded, false);

  const over = calculateGoalProgress({
    targetAmountMinor: 100000,
    currentAmountMinor: 125000,
  });
  assert.equal(over.remainingMinor, 0);
  assert.equal(over.progressPercent, 125);
  assert.equal(over.isCompleted, true);
  assert.equal(over.isOverfunded, true);
});

test('Weekly financial calculation computes actuals and 7-day averages accurately', () => {
  // Week starting Saturday 2026-11-21 to Friday 2026-11-27
  const wk = getWeekRange('2026-11-25', 6);
  assert.equal(wk.start, '2026-11-21');
  assert.equal(wk.end, '2026-11-27');

  const result = calculateWeeklyOverview(
    wk.start,
    wk.end,
    [
      { type: 'income', amountMinor: 70000, transactionDate: '2026-11-21T10:00:00' },
      { type: 'expense', amountMinor: 14000, transactionDate: '2026-11-22T12:00:00' },
      { type: 'expense', amountMinor: 21000, transactionDate: '2026-11-25T15:00:00' },
      // Outside week should be ignored
      { type: 'expense', amountMinor: 99999, transactionDate: '2026-11-28T09:00:00' },
    ],
    6,
  );

  assert.equal(result.weeklyIncomeMinor, 70000);
  assert.equal(result.weeklyExpensesMinor, 35000);
  assert.equal(result.weeklySavingsMinor, 35000);
  assert.equal(result.avgDailyIncomeMinor, 10000);
  assert.equal(result.avgDailyExpensesMinor, 5000);
  assert.equal(result.avgDailySavingsMinor, 5000);
  assert.equal(result.dailyBreakdown.length, 7);
});

test('Category breakdown and spending predictions behave cleanly', () => {
  const categories: Category[] = [
    {
      id: 'c1',
      name: 'Food',
      type: 'expense',
      icon: 'Utensils',
      color: '#F97316',
      isDefault: true,
      sortOrder: 1,
      createdAt: '',
      updatedAt: '',
    },
    {
      id: 'c2',
      name: 'Transport',
      type: 'expense',
      icon: 'Car',
      color: '#3B82F6',
      isDefault: true,
      sortOrder: 2,
      createdAt: '',
      updatedAt: '',
    },
  ];

  const breakdown = buildCategoryBreakdown(
    [
      { type: 'expense', categoryId: 'c1', amountMinor: 7500 },
      { type: 'expense', categoryId: 'c2', amountMinor: 2500 },
      { type: 'income', categoryId: 'inc1', amountMinor: 50000 },
    ],
    categories,
    'expense',
  );
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].categoryId, 'c1');
  assert.equal(breakdown[0].percentage, 75);

  const insufficient = calculateSpendingPredictions({
    currentDate: '2026-11-01',
    historicalMonthlyTotals: [],
    currentMonthCategoryTotals: [],
    categories,
    activeCategoryBudgetsMinor: new Map(),
    activeMonthlyBudgetMinor: null,
  });
  assert.equal(insufficient.hasSufficientData, false);

  const sufficient = calculateSpendingPredictions({
    currentDate: '2026-11-15',
    historicalMonthlyTotals: [
      { monthKey: '2026-09', categoryId: 'c1', totalMinor: 20000 },
      { monthKey: '2026-10', categoryId: 'c1', totalMinor: 30000 },
    ],
    currentMonthCategoryTotals: [{ categoryId: 'c1', totalMinor: 20000 }],
    categories,
    activeCategoryBudgetsMinor: new Map([['c1', 25000]]),
    activeMonthlyBudgetMinor: 30000,
  });
  assert.equal(sufficient.hasSufficientData, true);
  assert.equal(sufficient.monthsAnalyzed, 2);
  assert.ok(sufficient.predictedMonthTotalMinor > 25000);
  assert.equal(sufficient.highSpendingCategories[0].isLikelyOverBudget, true);
});

test('Date validation, formatting, and budget period ranges', () => {
  assert.equal(isValidDateString('2026-11-28'), true);
  assert.equal(isValidDateString('2024-02-29'), true);
  assert.equal(isValidDateString('2026-02-29'), false);
  assert.equal(isValidDateString('2026-13-01'), false);

  assert.equal(formatDisplayDate('2026-11-28', 'DD/MM/YYYY'), '28/11/2026');
  assert.equal(formatDisplayDate('2026-11-28', 'MM/DD/YYYY'), '11/28/2026');
  assert.equal(formatDisplayDate('2026-11-28', 'YYYY-MM-DD'), '2026-11-28');
  assert.equal(formatDisplayDate('2026-11-28', 'DD MMM YYYY'), '28 Nov 2026');

  const cur = getBudgetPeriodRange('monthly', '2026-11-15', 6);
  const prev = getPreviousBudgetPeriodRange('monthly', '2026-11-15', 6);
  assert.equal(cur.periodKey, 'M:2026-11');
  assert.equal(prev.periodKey, 'M:2026-10');

  // Inclusive Last 30 Days across month and year boundaries
  assert.deepEqual(getLastNDaysRange(30, '2026-12-11'), {
    start: '2026-11-12',
    end: '2026-12-11',
  });
  assert.deepEqual(getLastNDaysRange(30, '2026-01-10'), {
    start: '2025-12-12',
    end: '2026-01-10',
  });
});

test('Validation guards zero/negative amounts, self-transfers, overdraws, and PINs', () => {
  assert.equal(validateAmountInput('0', 'BDT', { allowZero: false }).valid, false);
  assert.equal(validateAmountInput('0', 'BDT', { allowZero: true }).valid, true);
  assert.equal(validateAmountInput('-5', 'BDT').valid, false);

  assert.equal(
    validateTransferInput({
      fromAccountId: 'a1',
      toAccountId: 'a1',
      amountMinor: 1000,
      fromAccountBalanceMinor: 5000,
    }).valid,
    false,
  );
  assert.equal(
    validateTransferInput({
      fromAccountId: 'a1',
      toAccountId: 'a2',
      amountMinor: 6000,
      fromAccountBalanceMinor: 5000,
      enforceBalance: true,
    }).valid,
    false,
  );
  assert.equal(
    validateTransferInput({
      fromAccountId: 'a1',
      toAccountId: 'a2',
      amountMinor: 3000,
      fromAccountBalanceMinor: 5000,
      enforceBalance: true,
    }).valid,
    true,
  );

  assert.equal(validatePin('1234').valid, true);
  assert.equal(validatePin('123456').valid, true);
  assert.equal(validatePin('123').valid, false);
  assert.equal(validatePin('12ab').valid, false);
});

test('CSV and PDF export formatters escape special characters and format totals', () => {
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  const csv = buildCsvString(['Name', 'Note'], [['Lunch', 'Rice, Fish']]);
  assert.equal(csv, 'Name,Note\r\nLunch,"Rice, Fish"');

  const tx: Transaction = {
    id: 'tx_1',
    accountId: 'acc_1',
    categoryId: 'cat_1',
    type: 'expense',
    amountMinor: 25000,
    description: 'Team lunch',
    source: '',
    transactionDate: '2026-11-28T13:30:00',
    paymentMethod: 'cash',
    receiptUri: null,
    createdAt: '2026-11-28T13:30:00',
    updatedAt: '2026-11-28T13:30:00',
    accountName: 'Cash Wallet',
    categoryName: 'Food & Dining',
  };
  const txCsv = buildTransactionsCsv([tx], 'BDT', 'DD/MM/YYYY');
  assert.match(txCsv, /Food & Dining/);
  assert.match(txCsv, /৳250\.00/);

  const acc: Account = {
    id: 'acc_1',
    name: 'bKash',
    type: 'mobile_banking',
    provider: 'bKash',
    icon: 'Smartphone',
    color: '#E2136E',
    openingBalanceMinor: 100000,
    currentBalanceMinor: 75000,
    currency: 'BDT',
    isActive: true,
    includeInTotal: true,
    createdAt: '',
    updatedAt: '',
  };
  assert.match(buildAccountsCsv([acc], 'BDT'), /bKash/);

  const html = buildReportPdfHtml({
    report: {
      title: 'Monthly Financial Report',
      startDate: '2026-11-01',
      endDate: '2026-11-30',
      totalIncomeMinor: 500000,
      totalExpenseMinor: 25000,
      netSavingsMinor: 475000,
      averageDailySpendingMinor: 833,
      previousPeriodExpenseMinor: 20000,
      monthOverMonthChangePercent: 25,
      highestCategory: {
        categoryId: 'cat_1',
        categoryName: 'Food & Dining',
        categoryIcon: 'Utensils',
        categoryColor: '#F97316',
        totalMinor: 25000,
        transactionCount: 1,
        percentage: 100,
      },
      categoryBreakdown: [
        {
          categoryId: 'cat_1',
          categoryName: 'Food & Dining',
          categoryIcon: 'Utensils',
          categoryColor: '#F97316',
          totalMinor: 25000,
          transactionCount: 1,
          percentage: 100,
        },
      ],
      biggestTransactions: [tx],
      allTransactions: [tx],
      timeSeries: [],
    },
    currencyCode: 'BDT',
    dateFormat: 'DD/MM/YYYY',
    userName: 'Tester',
  });
  assert.match(html, /PocketWallet Financial Report/);
  assert.match(html, /Food &amp; Dining/);
});
