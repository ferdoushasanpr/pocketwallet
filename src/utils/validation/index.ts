import { getCurrencyInfo } from '@/constants/currencies';
import { parseDecimalToMinorUnits } from '@/utils/currency';
import { isValidDateString } from '@/utils/date';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAmountInput(
  rawAmount: string,
  currencyCode: string,
  options?: { allowZero?: boolean; maxMinor?: number },
): { valid: boolean; amountMinor?: number; error?: string } {
  const info = getCurrencyInfo(currencyCode);
  const parsed = parseDecimalToMinorUnits(rawAmount, info.minorDigits);
  if (parsed === null) {
    return { valid: false, error: 'Please enter a valid numeric amount.' };
  }
  if (parsed < 0) {
    return { valid: false, error: 'Amount cannot be negative.' };
  }
  if (!options?.allowZero && parsed === 0) {
    return { valid: false, error: 'Amount must be greater than zero.' };
  }
  if (options?.maxMinor !== undefined && parsed > options.maxMinor) {
    return { valid: false, error: 'Amount exceeds the maximum allowed limit.' };
  }
  return { valid: true, amountMinor: parsed };
}

export function validateRequiredText(
  value: string,
  fieldName: string,
  minLen = 1,
  maxLen = 80,
): ValidationResult {
  const trimmed = value.trim();
  if (trimmed.length < minLen) {
    return { valid: false, error: `${fieldName} is required.` };
  }
  if (trimmed.length > maxLen) {
    return {
      valid: false,
      error: `${fieldName} must be ${maxLen} characters or fewer.`,
    };
  }
  return { valid: true };
}

export function validateTransferInput(params: {
  fromAccountId: string;
  toAccountId: string;
  amountMinor: number;
  fromAccountBalanceMinor: number;
  enforceBalance?: boolean;
}): ValidationResult {
  if (!params.fromAccountId) {
    return { valid: false, error: 'Please select a source account.' };
  }
  if (!params.toAccountId) {
    return { valid: false, error: 'Please select a destination account.' };
  }
  if (params.fromAccountId === params.toAccountId) {
    return {
      valid: false,
      error: 'Source and destination accounts cannot be the same.',
    };
  }
  if (params.amountMinor <= 0) {
    return { valid: false, error: 'Transfer amount must be greater than zero.' };
  }
  if (params.enforceBalance && params.amountMinor > params.fromAccountBalanceMinor) {
    return {
      valid: false,
      error: 'Insufficient available balance in the source account.',
    };
  }
  return { valid: true };
}

export function validatePin(pin: string): ValidationResult {
  if (!/^\d{4,6}$/.test(pin)) {
    return { valid: false, error: 'PIN must be 4 to 6 numeric digits.' };
  }
  return { valid: true };
}

export function validateDate(dateStr: string, fieldName = 'Date'): ValidationResult {
  if (!isValidDateString(dateStr)) {
    return { valid: false, error: `${fieldName} must be a valid YYYY-MM-DD date.` };
  }
  return { valid: true };
}
