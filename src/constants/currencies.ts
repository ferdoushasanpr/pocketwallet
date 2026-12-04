export interface CurrencyInfo {
  code: string;
  symbol: string;
  name: string;
  minorDigits: number;
  locale: string;
}

export const CURRENCIES: CurrencyInfo[] = [
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', minorDigits: 2, locale: 'en-BD' },
  { code: 'USD', symbol: '$', name: 'US Dollar', minorDigits: 2, locale: 'en-US' },
  { code: 'EUR', symbol: '€', name: 'Euro', minorDigits: 2, locale: 'en-IE' },
  { code: 'GBP', symbol: '£', name: 'British Pound', minorDigits: 2, locale: 'en-GB' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', minorDigits: 2, locale: 'en-IN' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', minorDigits: 0, locale: 'ja-JP' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', minorDigits: 2, locale: 'en-CA' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', minorDigits: 2, locale: 'en-AU' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', minorDigits: 2, locale: 'en-SG' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', minorDigits: 2, locale: 'en-AE' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', minorDigits: 2, locale: 'en-SA' },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', minorDigits: 2, locale: 'en-MY' },
];

export const CURRENCY_MAP: Record<string, CurrencyInfo> = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c]),
);

export function getCurrencyInfo(code: string): CurrencyInfo {
  return CURRENCY_MAP[code] ?? CURRENCY_MAP.BDT;
}
