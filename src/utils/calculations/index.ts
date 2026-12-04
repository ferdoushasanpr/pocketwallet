import type {
  Budget,
  BudgetProgress,
  BudgetStatus,
  Category,
  CategoryBreakdownItem,
  CategoryPrediction,
  FirstDayOfWeek,
  SavingsGoal,
  SpendingPredictionSummary,
  Transaction,
  WeeklyOverviewResult,
} from '@/types';
import {
  addDays,
  daysInMonth,
  extractDatePart,
  getWeekdayLabel,
  parseLocalDate,
} from '@/utils/date';

export interface AccountBalanceInput {
  openingBalanceMinor: number;
  incomeMinor: number;
  expenseMinor: number;
  incomingTransfersMinor: number;
  outgoingTransfersMinor: number;
  netSavingsAllocatedMinor?: number;
}

/**
 * Account Balance = Opening Balance + Income - Expenses + Incoming Transfers - Outgoing Transfers - Net Savings Deposits.
 * Pure integer arithmetic.
 */
export function calculateAccountBalance(input: AccountBalanceInput): number {
  const savingsOut = input.netSavingsAllocatedMinor ?? 0;
  return (
    Math.trunc(input.openingBalanceMinor) +
    Math.trunc(input.incomeMinor) -
    Math.trunc(input.expenseMinor) +
    Math.trunc(input.incomingTransfersMinor) -
    Math.trunc(input.outgoingTransfersMinor) -
    Math.trunc(savingsOut)
  );
}

/**
 * Combined balance across all active accounts included in total balance.
 */
export function calculateTotalBalance(
  accounts: {
    currentBalanceMinor: number;
    isActive: boolean;
    includeInTotal: boolean;
  }[],
): number {
  let sum = 0;
  for (const acc of accounts) {
    if (acc.isActive && acc.includeInTotal) {
      sum += Math.trunc(acc.currentBalanceMinor);
    }
  }
  return sum;
}

/**
 * Net savings for a period = Income - Expenses (transfers excluded).
 */
export function calculateSavings(incomeMinor: number, expenseMinor: number): number {
  return Math.trunc(incomeMinor) - Math.trunc(expenseMinor);
}

export function calculateRemainingBudget(
  budgetAmountMinor: number,
  spentMinor: number,
  carryForwardMinor = 0,
): number {
  return Math.trunc(budgetAmountMinor) + Math.trunc(carryForwardMinor) - Math.trunc(spentMinor);
}

export function calculateBudgetProgress(
  budget: Budget,
  spentMinor: number,
  carryForwardMinor: number,
  periodStart: string,
  periodEnd: string,
  periodKey: string,
  categoryMeta?: { name: string; color: string; icon: string } | null,
): BudgetProgress {
  const effectiveBudgetMinor = Math.max(
    0,
    Math.trunc(budget.amountMinor) + Math.trunc(carryForwardMinor),
  );
  const safeSpent = Math.max(0, Math.trunc(spentMinor));
  const remainingMinor = effectiveBudgetMinor - safeSpent;

  let usagePercent = 0;
  if (effectiveBudgetMinor > 0) {
    // Integer-safe percentage rounded to nearest integer (or 1 decimal via tenths)
    usagePercent = Math.round((safeSpent * 1000) / effectiveBudgetMinor) / 10;
  } else if (safeSpent > 0) {
    usagePercent = 100;
  }

  let status: BudgetStatus = 'normal';
  if (safeSpent > effectiveBudgetMinor || (effectiveBudgetMinor > 0 && usagePercent >= 100)) {
    status = 'exceeded';
  } else if (usagePercent >= 75) {
    status = 'warning';
  }

  return {
    ...budget,
    spentMinor: safeSpent,
    carryForwardMinor: Math.trunc(carryForwardMinor),
    effectiveBudgetMinor,
    remainingMinor,
    usagePercent,
    status,
    periodStart,
    periodEnd,
    periodKey,
    categoryName: categoryMeta?.name ?? null,
    categoryColor: categoryMeta?.color ?? null,
    categoryIcon: categoryMeta?.icon ?? null,
  };
}

export function calculateGoalProgress(
  goal: Pick<SavingsGoal, 'targetAmountMinor' | 'currentAmountMinor'>,
): {
  remainingMinor: number;
  progressPercent: number;
  isOverfunded: boolean;
  isCompleted: boolean;
} {
  const target = Math.max(0, Math.trunc(goal.targetAmountMinor));
  const current = Math.max(0, Math.trunc(goal.currentAmountMinor));
  const remainingMinor = Math.max(0, target - current);
  const isOverfunded = target > 0 && current > target;
  const isCompleted = target > 0 && current >= target;

  let progressPercent = 0;
  if (target > 0) {
    progressPercent = Math.round((current * 1000) / target) / 10;
  }

  return {
    remainingMinor,
    progressPercent,
    isOverfunded,
    isCompleted,
  };
}

/**
 * Dedicated Weekly Financial Calculation (Section 5.13):
 * Computes weekly income, weekly expenses, weekly savings, average daily figures,
 * and day-by-day actual totals respecting the user's first day of the week.
 */
export function calculateWeeklyOverview(
  weekStart: string,
  weekEnd: string,
  transactions: Pick<Transaction, 'type' | 'amountMinor' | 'transactionDate'>[],
  _firstDayOfWeek: FirstDayOfWeek,
): WeeklyOverviewResult {
  const daysInWeek = 7;
  const dailyMap = new Map<string, { incomeMinor: number; expenseMinor: number }>();

  for (let i = 0; i < daysInWeek; i++) {
    const d = addDays(weekStart, i);
    dailyMap.set(d, { incomeMinor: 0, expenseMinor: 0 });
  }

  let weeklyIncomeMinor = 0;
  let weeklyExpensesMinor = 0;

  for (const tx of transactions) {
    const dayKey = extractDatePart(tx.transactionDate);
    if (dayKey < weekStart || dayKey > weekEnd) continue;
    const amt = Math.trunc(tx.amountMinor);
    const bucket = dailyMap.get(dayKey);

    if (tx.type === 'income') {
      weeklyIncomeMinor += amt;
      if (bucket) bucket.incomeMinor += amt;
    } else if (tx.type === 'expense') {
      weeklyExpensesMinor += amt;
      if (bucket) bucket.expenseMinor += amt;
    }
  }

  const weeklySavingsMinor = calculateSavings(weeklyIncomeMinor, weeklyExpensesMinor);
  const avgDailyIncomeMinor = Math.trunc(Math.round(weeklyIncomeMinor / daysInWeek));
  const avgDailyExpensesMinor = Math.trunc(Math.round(weeklyExpensesMinor / daysInWeek));
  const avgDailySavingsMinor = Math.trunc(Math.round(weeklySavingsMinor / daysInWeek));

  const dailyBreakdown = Array.from(dailyMap.entries()).map(([date, vals]) => {
    const dt = parseLocalDate(date);
    return {
      date,
      dayLabel: getWeekdayLabel(dt.getDay()),
      incomeMinor: vals.incomeMinor,
      expenseMinor: vals.expenseMinor,
      netMinor: vals.incomeMinor - vals.expenseMinor,
    };
  });

  return {
    weekStart,
    weekEnd,
    daysInWeek,
    weeklyIncomeMinor,
    weeklyExpensesMinor,
    weeklySavingsMinor,
    avgDailyIncomeMinor,
    avgDailyExpensesMinor,
    avgDailySavingsMinor,
    dailyBreakdown,
  };
}

export function buildCategoryBreakdown(
  transactions: Pick<Transaction, 'type' | 'categoryId' | 'amountMinor'>[],
  categories: Category[],
  targetType: 'expense' | 'income' = 'expense',
): CategoryBreakdownItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { totalMinor: number; count: number }>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== targetType) continue;
    const amt = Math.trunc(tx.amountMinor);
    grandTotal += amt;
    const prev = totals.get(tx.categoryId) ?? { totalMinor: 0, count: 0 };
    totals.set(tx.categoryId, {
      totalMinor: prev.totalMinor + amt,
      count: prev.count + 1,
    });
  }

  const items: CategoryBreakdownItem[] = [];
  for (const [categoryId, stats] of totals.entries()) {
    const cat = catMap.get(categoryId);
    const percentage =
      grandTotal > 0 ? Math.round((stats.totalMinor * 1000) / grandTotal) / 10 : 0;
    items.push({
      categoryId,
      categoryName: cat?.name ?? 'Uncategorized',
      categoryIcon: cat?.icon ?? 'Tag',
      categoryColor: cat?.color ?? '#64748B',
      totalMinor: stats.totalMinor,
      transactionCount: stats.count,
      percentage,
    });
  }

  return items.sort((a, b) => b.totalMinor - a.totalMinor);
}

/**
 * Transparent statistical spending prediction (Section 5.15):
 * Combines historical monthly averages with current-month pace extrapolation.
 * Never fabricates predictions when insufficient history exists.
 */
export function calculateSpendingPredictions(params: {
  currentDate: string;
  historicalMonthlyTotals: { monthKey: string; categoryId: string; totalMinor: number }[];
  currentMonthCategoryTotals: { categoryId: string; totalMinor: number }[];
  categories: Category[];
  activeCategoryBudgetsMinor: Map<string, number>;
  activeMonthlyBudgetMinor: number | null;
}): SpendingPredictionSummary {
  const distinctMonths = Array.from(
    new Set(params.historicalMonthlyTotals.map((r) => r.monthKey)),
  ).sort();
  const monthsAnalyzed = distinctMonths.length;

  let currentMonthActualMinor = 0;
  const currentByCat = new Map<string, number>();
  for (const row of params.currentMonthCategoryTotals) {
    const amt = Math.trunc(row.totalMinor);
    currentMonthActualMinor += amt;
    currentByCat.set(row.categoryId, (currentByCat.get(row.categoryId) ?? 0) + amt);
  }

  const dt = parseLocalDate(params.currentDate);
  const elapsedDays = Math.max(1, dt.getDate());
  const totalDaysInCurrentMonth = daysInMonth(dt.getFullYear(), dt.getMonth());
  const extrapolatedDailyAvgMinor = Math.trunc(
    Math.round(currentMonthActualMinor / elapsedDays),
  );

  // Require at least 1 complete historical month OR at least 3 days of current-month data with spending
  if (monthsAnalyzed === 0 && (currentMonthActualMinor === 0 || elapsedDays < 3)) {
    return {
      hasSufficientData: false,
      monthsAnalyzed,
      reasonIfInsufficient:
        'At least one prior month of expenses or 3+ days of current-month spending is required to generate reliable statistical predictions.',
      currentMonthActualMinor,
      predictedMonthTotalMinor: 0,
      historicalMonthlyAvgMinor: 0,
      extrapolatedDailyAvgMinor,
      activeMonthlyBudgetMinor: params.activeMonthlyBudgetMinor,
      predictedVsBudgetMinor: null,
      highSpendingCategories: [],
    };
  }

  // Monthly totals per past month
  const monthSums = new Map<string, number>();
  const histByCatByMonth = new Map<string, Map<string, number>>();
  for (const row of params.historicalMonthlyTotals) {
    const amt = Math.trunc(row.totalMinor);
    monthSums.set(row.monthKey, (monthSums.get(row.monthKey) ?? 0) + amt);
    if (!histByCatByMonth.has(row.categoryId)) {
      histByCatByMonth.set(row.categoryId, new Map());
    }
    const catMonths = histByCatByMonth.get(row.categoryId)!;
    catMonths.set(row.monthKey, (catMonths.get(row.monthKey) ?? 0) + amt);
  }

  const historicalMonthlyAvgMinor =
    monthsAnalyzed > 0
      ? Math.trunc(
          Math.round(
            Array.from(monthSums.values()).reduce((a, b) => a + b, 0) / monthsAnalyzed,
          ),
        )
      : Math.trunc(Math.round((currentMonthActualMinor * totalDaysInCurrentMonth) / elapsedDays));

  // Blend historical average with current month daily extrapolation based on month progress
  const pacePredictedTotal = Math.trunc(
    Math.round((currentMonthActualMinor * totalDaysInCurrentMonth) / elapsedDays),
  );
  const currentWeightPercent = Math.min(80, Math.round((elapsedDays * 100) / totalDaysInCurrentMonth));
  const predictedMonthTotalMinor =
    monthsAnalyzed > 0
      ? Math.trunc(
          Math.round(
            (pacePredictedTotal * currentWeightPercent +
              historicalMonthlyAvgMinor * (100 - currentWeightPercent)) /
              100,
          ),
        )
      : pacePredictedTotal;

  const catMap = new Map(params.categories.filter((c) => c.type === 'expense').map((c) => [c.id, c]));
  const allCatIds = new Set<string>([
    ...Array.from(histByCatByMonth.keys()),
    ...Array.from(currentByCat.keys()),
  ]);

  const categoryPredictions: CategoryPrediction[] = [];
  for (const categoryId of allCatIds) {
    const cat = catMap.get(categoryId);
    if (!cat) continue;
    const catMonths = histByCatByMonth.get(categoryId);
    const histSum = catMonths
      ? Array.from(catMonths.values()).reduce((a, b) => a + b, 0)
      : 0;
    const historicalAvgMinor =
      monthsAnalyzed > 0 ? Math.trunc(Math.round(histSum / monthsAnalyzed)) : 0;
    const currentActual = currentByCat.get(categoryId) ?? 0;
    const paceCat = Math.trunc(Math.round((currentActual * totalDaysInCurrentMonth) / elapsedDays));

    const predictedMonthMinor =
      monthsAnalyzed > 0
        ? Math.trunc(
            Math.round(
              (paceCat * currentWeightPercent +
                historicalAvgMinor * (100 - currentWeightPercent)) /
                100,
            ),
          )
        : paceCat;

    const trendPercent =
      historicalAvgMinor > 0
        ? Math.round(((predictedMonthMinor - historicalAvgMinor) * 1000) / historicalAvgMinor) / 10
        : 0;

    const budgetMinor = params.activeCategoryBudgetsMinor.get(categoryId) ?? null;
    const isLikelyOverBudget = budgetMinor !== null && predictedMonthMinor > budgetMinor;

    if (predictedMonthMinor > 0 || historicalAvgMinor > 0) {
      categoryPredictions.push({
        categoryId,
        categoryName: cat.name,
        categoryColor: cat.color,
        categoryIcon: cat.icon,
        historicalAvgMinor,
        currentMonthActualMinor: currentActual,
        predictedMonthMinor,
        trendPercent,
        budgetMinor,
        isLikelyOverBudget,
      });
    }
  }

  categoryPredictions.sort((a, b) => b.predictedMonthMinor - a.predictedMonthMinor);

  const predictedVsBudgetMinor =
    params.activeMonthlyBudgetMinor !== null
      ? params.activeMonthlyBudgetMinor - predictedMonthTotalMinor
      : null;

  return {
    hasSufficientData: true,
    monthsAnalyzed,
    currentMonthActualMinor,
    predictedMonthTotalMinor,
    historicalMonthlyAvgMinor,
    extrapolatedDailyAvgMinor,
    activeMonthlyBudgetMinor: params.activeMonthlyBudgetMinor,
    predictedVsBudgetMinor,
    highSpendingCategories: categoryPredictions.slice(0, 6),
  };
}
