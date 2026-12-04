import { AccountType, CategoryType, PaymentMethod } from '@/types';

export interface DefaultCategorySeed {
  id: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  sortOrder: number;
}

export const DEFAULT_EXPENSE_CATEGORIES: DefaultCategorySeed[] = [
  { id: 'cat_exp_food', name: 'Food & Dining', type: 'expense', icon: 'Utensils', color: '#F97316', sortOrder: 1 },
  { id: 'cat_exp_transport', name: 'Transportation', type: 'expense', icon: 'Car', color: '#3B82F6', sortOrder: 2 },
  { id: 'cat_exp_shopping', name: 'Shopping', type: 'expense', icon: 'ShoppingBag', color: '#EC4899', sortOrder: 3 },
  { id: 'cat_exp_entertainment', name: 'Entertainment', type: 'expense', icon: 'Film', color: '#8B5CF6', sortOrder: 4 },
  { id: 'cat_exp_healthcare', name: 'Healthcare', type: 'expense', icon: 'HeartPulse', color: '#EF4444', sortOrder: 5 },
  { id: 'cat_exp_education', name: 'Education', type: 'expense', icon: 'GraduationCap', color: '#06B6D4', sortOrder: 6 },
  { id: 'cat_exp_bills', name: 'Bills & Utilities', type: 'expense', icon: 'Zap', color: '#EAB308', sortOrder: 7 },
  { id: 'cat_exp_housing', name: 'Housing', type: 'expense', icon: 'Home', color: '#6366F1', sortOrder: 8 },
  { id: 'cat_exp_travel', name: 'Travel', type: 'expense', icon: 'Plane', color: '#14B8A6', sortOrder: 9 },
  { id: 'cat_exp_personal', name: 'Personal Care', type: 'expense', icon: 'Sparkles', color: '#D946EF', sortOrder: 10 },
];

export const DEFAULT_INCOME_CATEGORIES: DefaultCategorySeed[] = [
  { id: 'cat_inc_salary', name: 'Salary', type: 'income', icon: 'Briefcase', color: '#16A34A', sortOrder: 1 },
  { id: 'cat_inc_business', name: 'Business', type: 'income', icon: 'Store', color: '#0EA5E9', sortOrder: 2 },
  { id: 'cat_inc_freelance', name: 'Freelance', type: 'income', icon: 'Laptop', color: '#84CC16', sortOrder: 3 },
  { id: 'cat_inc_investment', name: 'Investment', type: 'income', icon: 'TrendingUp', color: '#10B981', sortOrder: 4 },
  { id: 'cat_inc_rental', name: 'Rental Income', type: 'income', icon: 'Building2', color: '#F59E0B', sortOrder: 5 },
  { id: 'cat_inc_gifts', name: 'Gifts', type: 'income', icon: 'Gift', color: '#EC4899', sortOrder: 6 },
  { id: 'cat_inc_other', name: 'Other Income', type: 'income', icon: 'CircleDollarSign', color: '#64748B', sortOrder: 7 },
];

export interface AccountPreset {
  key: string;
  name: string;
  provider: string;
  type: AccountType;
  icon: string;
  color: string;
}

export const ACCOUNT_PRESETS: AccountPreset[] = [
  { key: 'cash', name: 'Cash Wallet', provider: 'Cash', type: 'cash', icon: 'Banknote', color: '#65A30D' },
  { key: 'bkash', name: 'bKash', provider: 'bKash', type: 'mobile_banking', icon: 'Smartphone', color: '#E2136E' },
  { key: 'nagad', name: 'Nagad', provider: 'Nagad', type: 'mobile_banking', icon: 'Smartphone', color: '#F26522' },
  { key: 'rocket', name: 'Rocket', provider: 'Rocket', type: 'mobile_banking', icon: 'Smartphone', color: '#8C3494' },
  { key: 'bank', name: 'Bank Account', provider: 'Bank', type: 'bank', icon: 'Landmark', color: '#2563EB' },
  { key: 'custom', name: 'Custom Account', provider: 'Custom', type: 'custom', icon: 'Wallet', color: '#0D9488' },
];

export const PAYMENT_METHODS: { value: PaymentMethod; label: string; icon: string }[] = [
  { value: 'cash', label: 'Cash', icon: 'Banknote' },
  { value: 'mobile_banking', label: 'Mobile Banking', icon: 'Smartphone' },
  { value: 'bank_transfer', label: 'Bank Transfer', icon: 'Landmark' },
  { value: 'debit_card', label: 'Debit Card', icon: 'CreditCard' },
  { value: 'credit_card', label: 'Credit Card', icon: 'CreditCard' },
  { value: 'other', label: 'Other', icon: 'Wallet' },
];

export const CATEGORY_ICON_OPTIONS = [
  'Utensils',
  'Car',
  'ShoppingBag',
  'Film',
  'HeartPulse',
  'GraduationCap',
  'Zap',
  'Home',
  'Plane',
  'Sparkles',
  'Briefcase',
  'Store',
  'Laptop',
  'TrendingUp',
  'Building2',
  'Gift',
  'CircleDollarSign',
  'Coffee',
  'Wifi',
  'Phone',
  'Dumbbell',
  'BookOpen',
  'Shield',
  'Wallet',
];

export const COLOR_PALETTE_OPTIONS = [
  '#65A30D',
  '#16A34A',
  '#0D9488',
  '#0EA5E9',
  '#2563EB',
  '#6366F1',
  '#8B5CF6',
  '#D946EF',
  '#EC4899',
  '#E11D48',
  '#F97316',
  '#EAB308',
  '#E2136E',
  '#F26522',
  '#8C3494',
  '#64748B',
];
