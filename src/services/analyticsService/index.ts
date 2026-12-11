import { accountRepository } from '@/database/repositories/accountRepository';
import { budgetRepository } from '@/database/repositories/budgetRepository';
import { categoryRepository } from '@/database/repositories/categoryRepository';
import { transactionRepository } from '@/database/repositories/transactionRepository';
import { budgetService } from '@/services/budgetService';
import {
  CategoryBreakdownItem,
  FirstDayOfWeek,
  SpendingPredictionSummary,
  Transaction,
  WeeklyOverviewResult,
} from '@/types';
import {
  buildCategoryBreakdown,
  calculateSavings,
  calculateSpendingPredictions,
  calculateTotalBalance,
  calculateWeeklyOverview,
} from '@/utils/calculations';
import {
  addDays,
  getLastNDaysRange,
  getMonthLabel,
  getMonthRange,
  getWeekRange,
  getYearRange,
  pad2,
  parseLocalDate,
  todayDateString,
} from '@/utils/date';

export type DashboardPeriod =
  | 'today'
  | 'week'
  | 'last_30_days'
  | 'month'
  | 'year'
  | 'all';

export interface MonthlyBarPoint {
  monthKey: string;
  label: string;
  incomeMinor: number;
  expenseMinor: number;
}

export interface TrendLinePoint {
  date: string;
  label: string;
  amountMinor: number;
}

export interface DashboardSummary {
  totalBalanceMinor: number;
  periodIncomeMinor: number;
  periodExpenseMinor: number;
  todaySpendingMinor: number;
  monthSpendingMinor: number;
  monthIncomeMinor: number;
  remainingBudgetMinor: number | null;
  activeBudgetTotalMinor: number | null;
  categoryBreakdown: CategoryBreakdownItem[];
  monthlySeries: MonthlyBarPoint[];
  spendingTrend: TrendLinePoint[];
  recentTransactions: Transaction[];
}

export interface ComprehensiveReport {
  title: string;
  startDate: string;
  endDate: string;
  totalIncomeMinor: number;
  totalExpenseMinor: number;
  netSavingsMinor: number;
  averageDailySpendingMinor: number;
  previousPeriodExpenseMinor: number;
  monthOverMonthChangePercent: number | null;
  highestCategory: CategoryBreakdownItem | null;
  categoryBreakdown: CategoryBreakdownItem[];
  biggestTransactions: Transaction[];
  allTransactions: Transaction[];
  timeSeries: { label: string; incomeMinor: number; expenseMinor: number }[];
}

export function resolvePeriodRange(
  period: DashboardPeriod,
  firstDayOfWeek: FirstDayOfWeek,
  referenceDate = todayDateString(),
): { startDate?: string; endDate?: string } {
  const dt = parseLocalDate(referenceDate);
  switch (period) {
    case 'today':
      return { startDate: referenceDate, endDate: referenceDate };
    case 'week': {
      const wk = getWeekRange(referenceDate, firstDayOfWeek);
      return { startDate: wk.start, endDate: wk.end };
    }
    case 'last_30_days': {
      const last30 = getLastNDaysRange(30, referenceDate);
      return { startDate: last30.start, endDate: last30.end };
    }
    case 'month': {
      const mo = getMonthRange(dt.getFullYear(), dt.getMonth());
      return { startDate: mo.start, endDate: mo.end };
    }
    case 'year': {
      const yr = getYearRange(dt.getFullYear());
      return { startDate: yr.start, endDate: yr.end };
    }
    case 'all':
    default:
      return {};
  }
}

export const analyticsService = {
  async getDashboardSummary(
    period: DashboardPeriod,
    firstDayOfWeek: FirstDayOfWeek,
  ): Promise<DashboardSummary> {
    const today = todayDateString();
    const dt = parseLocalDate(today);
    const currentMonth = getMonthRange(dt.getFullYear(), dt.getMonth());
    const periodRange = resolvePeriodRange(period, firstDayOfWeek, today);
    const last30Range = getLastNDaysRange(30, today);
    const trendStart = period === 'last_30_days' ? last30Range.start : currentMonth.start;
    const trendEnd = period === 'last_30_days' ? last30Range.end : currentMonth.end;

    // Build last 6 months range for Income vs Expense chart
    const sixMonthsAgo = new Date(dt.getFullYear(), dt.getMonth() - 5, 1);
    const startMonthKey = `${sixMonthsAgo.getFullYear()}-${pad2(sixMonthsAgo.getMonth() + 1)}`;
    const endMonthKey = currentMonth.monthKey;

    const [
      accounts,
      categories,
      periodTotals,
      todayTotals,
      monthTotals,
      periodTransactions,
      recentTransactions,
      monthlyRows,
      dailyTrendRows,
      budgetsWithProgress,
    ] = await Promise.all([
      accountRepository.getAll(false),
      categoryRepository.getAll(),
      transactionRepository.getTotalsForRange(
        periodRange.startDate,
        periodRange.endDate,
      ),
      transactionRepository.getTotalsForRange(today, today),
      transactionRepository.getTotalsForRange(currentMonth.start, currentMonth.end),
      transactionRepository.query({
        startDate: periodRange.startDate,
        endDate: periodRange.endDate,
        sortBy: 'newest',
      }),
      transactionRepository.query({ limit: 8, sortBy: 'newest' }),
      transactionRepository.getMonthlyTotalsForRange(startMonthKey, endMonthKey),
      transactionRepository.getDailyTotalsForRange(trendStart, trendEnd),
      budgetService.getBudgetsWithProgress(firstDayOfWeek, today, false),
    ]);

    const totalBalanceMinor = calculateTotalBalance(accounts);
    const categoryBreakdown = buildCategoryBreakdown(
      periodTransactions,
      categories,
      'expense',
    );

    // Remaining budget: prefer active overall monthly budget, else sum active monthly budgets
    const overallMonthly = budgetsWithProgress.find(
      (b) => b.categoryId === null && b.periodType === 'monthly',
    );
    let remainingBudgetMinor: number | null = null;
    let activeBudgetTotalMinor: number | null = null;
    if (overallMonthly) {
      remainingBudgetMinor = overallMonthly.remainingMinor;
      activeBudgetTotalMinor = overallMonthly.effectiveBudgetMinor;
    } else if (budgetsWithProgress.length > 0) {
      const monthlyCatBudgets = budgetsWithProgress.filter(
        (b) => b.periodType === 'monthly',
      );
      if (monthlyCatBudgets.length > 0) {
        activeBudgetTotalMinor = monthlyCatBudgets.reduce(
          (acc, b) => acc + b.effectiveBudgetMinor,
          0,
        );
        const totalSpent = monthlyCatBudgets.reduce((acc, b) => acc + b.spentMinor, 0);
        remainingBudgetMinor = activeBudgetTotalMinor - totalSpent;
      }
    }

    // Fill 6-month series cleanly including months with zero transactions
    const monthMap = new Map(monthlyRows.map((r) => [r.monthKey, r]));
    const monthlySeries: MonthlyBarPoint[] = [];
    for (let i = 5; i >= 0; i--) {
      const mDate = new Date(dt.getFullYear(), dt.getMonth() - i, 1);
      const mKey = `${mDate.getFullYear()}-${pad2(mDate.getMonth() + 1)}`;
      const found = monthMap.get(mKey);
      monthlySeries.push({
        monthKey: mKey,
        label: getMonthLabel(mDate.getFullYear(), mDate.getMonth()).split(' ')[0],
        incomeMinor: found?.incomeMinor ?? 0,
        expenseMinor: found?.expenseMinor ?? 0,
      });
    }

    // Daily spending trend: rolling 30 days when 'last_30_days' is selected, else current month up to today
    const dailyMap = new Map(dailyTrendRows.map((d) => [d.date, d.expenseMinor]));
    const spendingTrend: TrendLinePoint[] = [];
    if (period === 'last_30_days') {
      for (let i = 0; i < 30; i++) {
        const dStr = addDays(trendStart, i);
        const mNum = parseInt(dStr.slice(5, 7), 10);
        const dNum = parseInt(dStr.slice(8, 10), 10);
        spendingTrend.push({
          date: dStr,
          label: `${mNum}/${dNum}`,
          amountMinor: dailyMap.get(dStr) ?? 0,
        });
      }
    } else {
      const currentDayNum = dt.getDate();
      for (let day = 1; day <= currentDayNum; day++) {
        const dStr = `${currentMonth.monthKey}-${pad2(day)}`;
        spendingTrend.push({
          date: dStr,
          label: String(day),
          amountMinor: dailyMap.get(dStr) ?? 0,
        });
      }
    }

    return {
      totalBalanceMinor,
      periodIncomeMinor: periodTotals.incomeMinor,
      periodExpenseMinor: periodTotals.expenseMinor,
      todaySpendingMinor: todayTotals.expenseMinor,
      monthSpendingMinor: monthTotals.expenseMinor,
      monthIncomeMinor: monthTotals.incomeMinor,
      remainingBudgetMinor,
      activeBudgetTotalMinor,
      categoryBreakdown,
      monthlySeries,
      spendingTrend,
      recentTransactions,
    };
  },

  async getWeeklyOverview(
    referenceDateStr: string,
    firstDayOfWeek: FirstDayOfWeek,
    accountId?: string | null,
  ): Promise<WeeklyOverviewResult> {
    const range = getWeekRange(referenceDateStr, firstDayOfWeek);
    const transactions = await transactionRepository.query({
      startDate: range.start,
      endDate: range.end,
      accountId: accountId ?? undefined,
      sortBy: 'oldest',
    });
    return calculateWeeklyOverview(range.start, range.end, transactions, firstDayOfWeek);
  },

  async getSpendingPredictions(
    firstDayOfWeek: FirstDayOfWeek,
    accountId?: string | null,
  ): Promise<SpendingPredictionSummary> {
    const today = todayDateString();
    const dt = parseLocalDate(today);
    const currentMonth = getMonthRange(dt.getFullYear(), dt.getMonth());
    const acctFilter = accountId ?? undefined;

    const [categories, historicalRows, currentCatRows, budgets] = await Promise.all([
      categoryRepository.getAll('expense'),
      transactionRepository.getHistoricalExpenseByMonthAndCategory(
        currentMonth.monthKey,
        acctFilter,
      ),
      categoryRepository.getSpendingTotalsByCategory({
        startDate: currentMonth.start,
        endDate: currentMonth.end,
        type: 'expense',
        accountId: acctFilter,
      }),
      acctFilter
        ? Promise.resolve([])
        : budgetService.getBudgetsWithProgress(firstDayOfWeek, today, false),
    ]);

    const catBudgets = new Map<string, number>();
    let overallMonthlyBudget: number | null = null;
    for (const b of budgets) {
      if (b.periodType === 'monthly') {
        if (b.categoryId === null) {
          overallMonthlyBudget = b.effectiveBudgetMinor;
        } else {
          catBudgets.set(b.categoryId, b.effectiveBudgetMinor);
        }
      }
    }

    return calculateSpendingPredictions({
      currentDate: today,
      historicalMonthlyTotals: historicalRows,
      currentMonthCategoryTotals: currentCatRows.map((r) => ({
        categoryId: r.categoryId,
        totalMinor: r.totalMinor,
      })),
      categories,
      activeCategoryBudgetsMinor: catBudgets,
      activeMonthlyBudgetMinor: overallMonthlyBudget,
    });
  },

  async generateReport(params: {
    title: string;
    startDate: string;
    endDate: string;
    categoryId?: string | null;
    accountId?: string | null;
    groupBy?: 'day' | 'month';
  }): Promise<ComprehensiveReport> {
    const acctFilter = params.accountId ?? undefined;
    const [categories, transactions, dailyRows] = await Promise.all([
      categoryRepository.getAll(),
      transactionRepository.query({
        startDate: params.startDate,
        endDate: params.endDate,
        categoryId: params.categoryId ?? undefined,
        accountId: acctFilter,
        sortBy: 'newest',
      }),
      transactionRepository.getDailyTotalsForRange(
        params.startDate,
        params.endDate,
        acctFilter,
      ),
    ]);

    let totalIncomeMinor = 0;
    let totalExpenseMinor = 0;
    for (const tx of transactions) {
      if (tx.type === 'income') totalIncomeMinor += tx.amountMinor;
      else if (tx.type === 'expense') totalExpenseMinor += tx.amountMinor;
    }

    const startDt = parseLocalDate(params.startDate);
    const endDt = parseLocalDate(params.endDate);
    const daySpan = Math.max(
      1,
      Math.round((endDt.getTime() - startDt.getTime()) / (24 * 60 * 60 * 1000)) + 1,
    );
    const averageDailySpendingMinor = Math.trunc(Math.round(totalExpenseMinor / daySpan));

    // Previous period comparison of equal day span
    const prevEnd = addDays(params.startDate, -1);
    const prevStart = addDays(prevEnd, -(daySpan - 1));
    const prevTotals = await transactionRepository.getTotalsForRange(
      prevStart,
      prevEnd,
      acctFilter,
    );
    const previousPeriodExpenseMinor = prevTotals.expenseMinor;
    const monthOverMonthChangePercent =
      previousPeriodExpenseMinor > 0
        ? Math.round(
            ((totalExpenseMinor - previousPeriodExpenseMinor) * 1000) /
              previousPeriodExpenseMinor,
          ) / 10
        : null;

    const categoryBreakdown = buildCategoryBreakdown(transactions, categories, 'expense');
    const highestCategory = categoryBreakdown[0] ?? null;

    const biggestTransactions = [...transactions]
      .filter((t) => t.type === 'expense')
      .sort((a, b) => b.amountMinor - a.amountMinor)
      .slice(0, 5);

    let timeSeries: { label: string; incomeMinor: number; expenseMinor: number }[] = [];
    if (params.groupBy === 'month') {
      const startMonth = params.startDate.slice(0, 7);
      const endMonth = params.endDate.slice(0, 7);
      const monthRows = await transactionRepository.getMonthlyTotalsForRange(
        startMonth,
        endMonth,
        acctFilter,
      );
      timeSeries = monthRows.map((m) => ({
        label: m.monthKey.slice(5),
        incomeMinor: m.incomeMinor,
        expenseMinor: m.expenseMinor,
      }));
    } else {
      const crossMonth = params.startDate.slice(0, 7) !== params.endDate.slice(0, 7);
      timeSeries = dailyRows.map((d) => ({
        label: crossMonth
          ? `${parseInt(d.date.slice(5, 7), 10)}/${parseInt(d.date.slice(8, 10), 10)}`
          : d.date.slice(8),
        incomeMinor: d.incomeMinor,
        expenseMinor: d.expenseMinor,
      }));
    }

    return {
      title: params.title,
      startDate: params.startDate,
      endDate: params.endDate,
      totalIncomeMinor,
      totalExpenseMinor,
      netSavingsMinor: calculateSavings(totalIncomeMinor, totalExpenseMinor),
      averageDailySpendingMinor,
      previousPeriodExpenseMinor,
      monthOverMonthChangePercent,
      highestCategory,
      categoryBreakdown,
      biggestTransactions,
      allTransactions: transactions,
      timeSeries,
    };
  },

  async ensureAllBudgetsSynced(): Promise<number> {
    const active = await budgetRepository.getAll(false);
    return active.length;
  },
};
