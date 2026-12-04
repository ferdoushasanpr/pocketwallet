export type AccountType = 'cash' | 'bank' | 'mobile_banking' | 'custom';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  provider: string;
  icon: string;
  color: string;
  openingBalanceMinor: number;
  currentBalanceMinor: number;
  currency: string;
  isActive: boolean;
  includeInTotal: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CategoryType = 'expense' | 'income';

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export type TransactionType = 'income' | 'expense';

export type PaymentMethod =
  | 'cash'
  | 'mobile_banking'
  | 'bank_transfer'
  | 'debit_card'
  | 'credit_card'
  | 'other';

export interface Transaction {
  id: string;
  accountId: string;
  categoryId: string;
  type: TransactionType;
  amountMinor: number;
  description: string;
  source: string;
  transactionDate: string; // Local ISO YYYY-MM-DDTHH:mm:ss
  paymentMethod: PaymentMethod;
  receiptUri: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined fields for UI convenience
  accountName?: string;
  accountColor?: string;
  accountIcon?: string;
  categoryName?: string;
  categoryIcon?: string;
  categoryColor?: string;
}

export interface Transfer {
  id: string;
  fromAccountId: string;
  toAccountId: string;
  amountMinor: number;
  description: string;
  transferDate: string; // Local ISO YYYY-MM-DDTHH:mm:ss
  createdAt: string;
  updatedAt: string;
  fromAccountName?: string;
  fromAccountColor?: string;
  toAccountName?: string;
  toAccountColor?: string;
}

export type ActivityItem =
  | { kind: 'transaction'; date: string; data: Transaction }
  | { kind: 'transfer'; date: string; data: Transfer };

export type TransactionSortBy =
  | 'newest'
  | 'oldest'
  | 'highest_amount'
  | 'lowest_amount';

export interface TransactionFilter {
  type?: TransactionType | 'all';
  search?: string;
  categoryId?: string | null;
  accountId?: string | null;
  paymentMethod?: PaymentMethod | null;
  startDate?: string | null; // YYYY-MM-DD
  endDate?: string | null; // YYYY-MM-DD
  minAmountMinor?: number | null;
  maxAmountMinor?: number | null;
  sortBy?: TransactionSortBy;
  limit?: number;
  offset?: number;
}

export type BudgetPeriodType = 'monthly' | 'weekly' | 'yearly';
export type BudgetStatus = 'normal' | 'warning' | 'exceeded';

export interface Budget {
  id: string;
  name: string;
  categoryId: string | null; // null = overall budget across all expense categories
  periodType: BudgetPeriodType;
  amountMinor: number;
  carryForward: boolean;
  alertThresholds: number[]; // e.g. [50, 75, 90, 100]
  isActive: boolean;
  startDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetProgress extends Budget {
  spentMinor: number;
  carryForwardMinor: number;
  effectiveBudgetMinor: number;
  remainingMinor: number;
  usagePercent: number;
  status: BudgetStatus;
  periodStart: string;
  periodEnd: string;
  periodKey: string;
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon: string | null;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmountMinor: number;
  currentAmountMinor: number;
  targetDate: string | null; // YYYY-MM-DD
  isEmergencyFund: boolean;
  icon: string;
  color: string;
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type SavingsContributionType = 'deposit' | 'withdrawal';

export interface SavingsContribution {
  id: string;
  goalId: string;
  accountId: string | null;
  type: SavingsContributionType;
  amountMinor: number;
  note: string;
  contributionDate: string; // Local ISO YYYY-MM-DDTHH:mm:ss
  createdAt: string;
  accountName?: string | null;
}

export type ReminderType =
  | 'daily_expense'
  | 'recurring_payment'
  | 'upcoming_bill'
  | 'subscription'
  | 'savings_goal'
  | 'custom';

export type ReminderFrequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Reminder {
  id: string;
  title: string;
  type: ReminderType;
  amountMinor: number | null;
  frequency: ReminderFrequency;
  scheduledDate: string; // YYYY-MM-DD
  scheduledTime: string; // HH:mm
  dayOfWeek: number | null; // 0-6
  dayOfMonth: number | null; // 1-31
  isEnabled: boolean;
  notificationId: string | null;
  relatedId: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type NotificationSettingType =
  | 'daily_expense_reminder'
  | 'budget_alerts'
  | 'recurring_payments'
  | 'upcoming_bills'
  | 'subscriptions'
  | 'savings_goals'
  | 'weekly_summary'
  | 'monthly_summary';

export interface NotificationSetting {
  id: string;
  type: NotificationSettingType;
  enabled: boolean;
  preferredTime: string; // HH:mm
  frequency: ReminderFrequency;
  updatedAt: string;
}

export type ThemePreference = 'light' | 'dark' | 'system';
export type DateFormatPreference =
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'YYYY-MM-DD'
  | 'DD MMM YYYY';
export type FirstDayOfWeek = 0 | 1 | 6; // 0=Sunday, 1=Monday, 6=Saturday

export interface AppSettings {
  theme: ThemePreference;
  currency: string;
  dateFormat: DateFormatPreference;
  firstDayOfWeek: FirstDayOfWeek;
  profileName: string;
  profileEmail: string;
  profilePhone: string;
  profileBio: string;
  profilePhotoUri: string | null;
  onboardingCompleted: boolean;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  autoLockSeconds: number;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  categoryName: string;
  categoryIcon: string;
  categoryColor: string;
  totalMinor: number;
  transactionCount: number;
  percentage: number;
}

export interface WeeklyOverviewResult {
  weekStart: string; // YYYY-MM-DD
  weekEnd: string; // YYYY-MM-DD
  daysInWeek: number;
  weeklyIncomeMinor: number;
  weeklyExpensesMinor: number;
  weeklySavingsMinor: number;
  avgDailyIncomeMinor: number;
  avgDailyExpensesMinor: number;
  avgDailySavingsMinor: number;
  dailyBreakdown: {
    date: string; // YYYY-MM-DD
    dayLabel: string;
    incomeMinor: number;
    expenseMinor: number;
    netMinor: number;
  }[];
}

export interface CategoryPrediction {
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
  historicalAvgMinor: number;
  currentMonthActualMinor: number;
  predictedMonthMinor: number;
  trendPercent: number;
  budgetMinor: number | null;
  isLikelyOverBudget: boolean;
}

export interface SpendingPredictionSummary {
  hasSufficientData: boolean;
  monthsAnalyzed: number;
  reasonIfInsufficient?: string;
  currentMonthActualMinor: number;
  predictedMonthTotalMinor: number;
  historicalMonthlyAvgMinor: number;
  extrapolatedDailyAvgMinor: number;
  activeMonthlyBudgetMinor: number | null;
  predictedVsBudgetMinor: number | null;
  highSpendingCategories: CategoryPrediction[];
}
