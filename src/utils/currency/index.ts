import { getCurrencyInfo } from '@/constants/currencies';

/**
 * Parses a decimal string (e.g. "1250.75" or "-45.5") into integer minor units
 * using pure string/integer manipulation — zero floating-point arithmetic.
 */
export function parseDecimalToMinorUnits(
  rawInput: string,
  minorDigits = 2,
): number | null {
  const cleaned = rawInput.trim().replace(/,/g, '');
  if (!cleaned) return null;

  const match = /^([+-])?(\d+)(?:\.(\d*))?$/.exec(cleaned);
  if (!match) {
    // Also allow ".50"
    const dotOnly = /^([+-])?\.(\d+)$/.exec(cleaned);
    if (!dotOnly) return null;
    const sign = dotOnly[1] === '-' ? -1 : 1;
    const fracRaw = dotOnly[2];
    if (minorDigits === 0) return 0;
    const fracPadded = fracRaw.slice(0, minorDigits).padEnd(minorDigits, '0');
    const minor = parseInt(fracPadded, 10);
    return sign * minor;
  }

  const sign = match[1] === '-' ? -1 : 1;
  const wholePart = match[2];
  const fracRaw = match[3] ?? '';

  if (minorDigits === 0) {
    const whole = parseInt(wholePart, 10);
    if (!Number.isSafeInteger(whole)) return null;
    return sign * whole;
  }

  const scale = 10 ** minorDigits;
  const whole = parseInt(wholePart, 10);
  const fracDigits = fracRaw.slice(0, minorDigits).padEnd(minorDigits, '0');
  const frac = fracDigits.length > 0 ? parseInt(fracDigits, 10) : 0;

  const total = whole * scale + frac;
  if (!Number.isSafeInteger(total)) return null;
  return sign * total;
}

/**
 * Converts integer minor units into a plain editable decimal string (no grouping).
 */
export function formatMinorToEditableDecimal(
  amountMinor: number,
  minorDigits = 2,
): string {
  const isNeg = amountMinor < 0;
  const abs = Math.abs(Math.trunc(amountMinor));
  if (minorDigits === 0) {
    return `${isNeg ? '-' : ''}${abs}`;
  }
  const scale = 10 ** minorDigits;
  const whole = Math.floor(abs / scale);
  const frac = abs % scale;
  if (frac === 0) {
    return `${isNeg ? '-' : ''}${whole}`;
  }
  const fracStr = String(frac).padStart(minorDigits, '0').replace(/0+$/, '');
  return `${isNeg ? '-' : ''}${whole}.${fracStr}`;
}

/**
 * Formats integer minor units with grouping commas and currency symbol without floating-point errors.
 */
export function formatCurrency(
  amountMinor: number,
  currencyCode: string,
  options?: { showSign?: boolean; compact?: boolean; omitDecimalsIfWhole?: boolean },
): string {
  const info = getCurrencyInfo(currencyCode);
  if (options?.compact) {
    return formatCurrencyCompact(amountMinor, currencyCode, options.showSign);
  }

  const safeMinor = Math.trunc(amountMinor);
  const isNegative = safeMinor < 0;
  const abs = Math.abs(safeMinor);
  const scale = 10 ** info.minorDigits;
  const whole = Math.floor(abs / scale);
  const frac = info.minorDigits > 0 ? abs % scale : 0;

  const wholeFormatted = formatGroupedInteger(whole, info.code);
  const signPrefix = isNegative ? '-' : options?.showSign && safeMinor > 0 ? '+' : '';

  if (info.minorDigits === 0 || (options?.omitDecimalsIfWhole && frac === 0)) {
    return `${signPrefix}${info.symbol}${wholeFormatted}`;
  }

  const fracFormatted = String(frac).padStart(info.minorDigits, '0');
  return `${signPrefix}${info.symbol}${wholeFormatted}.${fracFormatted}`;
}

export function formatCurrencyCompact(
  amountMinor: number,
  currencyCode: string,
  showSign = false,
): string {
  const info = getCurrencyInfo(currencyCode);
  const safeMinor = Math.trunc(amountMinor);
  const isNegative = safeMinor < 0;
  const abs = Math.abs(safeMinor);
  const scale = 10 ** info.minorDigits;
  const whole = Math.floor(abs / scale);
  const signPrefix = isNegative ? '-' : showSign && safeMinor > 0 ? '+' : '';

  if (whole >= 1_000_000) {
    const tenths = Math.floor((whole * 10) / 1_000_000);
    const major = Math.floor(tenths / 10);
    const dec = tenths % 10;
    return `${signPrefix}${info.symbol}${major}${dec > 0 ? `.${dec}` : ''}M`;
  }
  if (whole >= 1_000) {
    const tenths = Math.floor((whole * 10) / 1_000);
    const major = Math.floor(tenths / 10);
    const dec = tenths % 10;
    return `${signPrefix}${info.symbol}${major}${dec > 0 ? `.${dec}` : ''}K`;
  }
  return formatCurrency(amountMinor, currencyCode, {
    showSign,
    omitDecimalsIfWhole: true,
  });
}

function formatGroupedInteger(value: number, currencyCode: string): string {
  const str = String(value);
  if (str.length <= 3) return str;

  // Use Indian/Bangladeshi 2,2,3 grouping for BDT and INR, standard 3,3,3 otherwise
  if (currencyCode === 'BDT' || currencyCode === 'INR') {
    const lastThree = str.slice(-3);
    const rest = str.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    return `${groupedRest},${lastThree}`;
  }

  return str.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
