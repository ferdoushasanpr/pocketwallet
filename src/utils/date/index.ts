import type {
  BudgetPeriodType,
  DateFormatPreference,
  FirstDayOfWeek,
} from '@/types';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toLocalDateString(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toLocalIsoDateTime(date: Date): string {
  return `${toLocalDateString(date)}T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
}

export function nowLocalIso(): string {
  return toLocalIsoDateTime(new Date());
}

export function todayDateString(): string {
  return toLocalDateString(new Date());
}

export function extractDatePart(isoOrDate: string): string {
  return isoOrDate.slice(0, 10);
}

export function extractTimePart(iso: string): string {
  if (iso.length >= 16 && iso[10] === 'T') {
    return iso.slice(11, 16);
  }
  return '00:00';
}

export function parseLocalDate(dateStr: string): Date {
  const clean = extractDatePart(dateStr);
  const [y, m, d] = clean.split('-').map((p) => parseInt(p, 10));
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function isValidDateString(dateStr: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return false;
  const year = parseInt(match[1], 10);
  const month = parseInt(match[2], 10);
  const day = parseInt(match[3], 10);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(year, month - 1, day);
  return (
    dt.getFullYear() === year &&
    dt.getMonth() === month - 1 &&
    dt.getDate() === day
  );
}

export function addDays(dateStr: string, deltaDays: number): string {
  const dt = parseLocalDate(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return toLocalDateString(dt);
}

export function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function formatDisplayDate(
  isoOrDate: string,
  format: DateFormatPreference = 'DD/MM/YYYY',
): string {
  const clean = extractDatePart(isoOrDate);
  if (!isValidDateString(clean)) return isoOrDate;
  const [y, m, d] = clean.split('-');
  const monthIdx = parseInt(m, 10) - 1;

  switch (format) {
    case 'MM/DD/YYYY':
      return `${m}/${d}/${y}`;
    case 'YYYY-MM-DD':
      return `${y}-${m}-${d}`;
    case 'DD MMM YYYY':
      return `${parseInt(d, 10)} ${MONTHS_SHORT[monthIdx] ?? m} ${y}`;
    case 'DD/MM/YYYY':
    default:
      return `${d}/${m}/${y}`;
  }
}

export function formatDisplayTime(iso: string): string {
  const timePart = extractTimePart(iso);
  const [hRaw, mRaw] = timePart.split(':');
  const h = parseInt(hRaw ?? '0', 10);
  const m = parseInt(mRaw ?? '0', 10);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad2(m)} ${period}`;
}

export function formatDisplayDateTime(
  iso: string,
  format: DateFormatPreference = 'DD/MM/YYYY',
): string {
  return `${formatDisplayDate(iso, format)} • ${formatDisplayTime(iso)}`;
}

export function getMonthLabel(year: number, monthIndex0: number): string {
  return `${MONTHS_SHORT[monthIndex0]} ${year}`;
}

export function getWeekdayLabel(dayIndex: number): string {
  return DAYS_SHORT[((dayIndex % 7) + 7) % 7];
}

export function getOrderedWeekdayLabels(firstDayOfWeek: FirstDayOfWeek): string[] {
  const labels: string[] = [];
  for (let i = 0; i < 7; i++) {
    labels.push(getWeekdayLabel(firstDayOfWeek + i));
  }
  return labels;
}

export function getMonthRange(year: number, monthIndex0: number): {
  start: string;
  end: string;
  monthKey: string;
} {
  const lastDay = daysInMonth(year, monthIndex0);
  const m = pad2(monthIndex0 + 1);
  return {
    start: `${year}-${m}-01`,
    end: `${year}-${m}-${pad2(lastDay)}`,
    monthKey: `${year}-${m}`,
  };
}

export function getYearRange(year: number): { start: string; end: string; yearKey: string } {
  return {
    start: `${year}-01-01`,
    end: `${year}-12-31`,
    yearKey: `${year}`,
  };
}

export function getWeekRange(
  referenceDateStr: string,
  firstDayOfWeek: FirstDayOfWeek,
): { start: string; end: string; weekKey: string } {
  const dt = parseLocalDate(referenceDateStr);
  const currentDay = dt.getDay(); // 0=Sun..6=Sat
  const offset = (currentDay - firstDayOfWeek + 7) % 7;
  const startDt = new Date(dt);
  startDt.setDate(dt.getDate() - offset);
  const endDt = new Date(startDt);
  endDt.setDate(startDt.getDate() + 6);
  const start = toLocalDateString(startDt);
  const end = toLocalDateString(endDt);
  return { start, end, weekKey: `W:${start}` };
}

/**
 * Returns an inclusive N-day date range ending on `referenceDateStr`
 * (e.g. `getLastNDaysRange(30, '2026-12-11')` -> `'2026-11-12'`..`'2026-12-11'`).
 */
export function getLastNDaysRange(
  days: number,
  referenceDateStr = todayDateString(),
): { start: string; end: string } {
  const safeDays = Math.max(1, Math.trunc(days));
  return {
    start: addDays(referenceDateStr, -(safeDays - 1)),
    end: referenceDateStr,
  };
}

export function getBudgetPeriodRange(
  periodType: BudgetPeriodType,
  referenceDateStr: string,
  firstDayOfWeek: FirstDayOfWeek,
): { start: string; end: string; periodKey: string } {
  const dt = parseLocalDate(referenceDateStr);
  if (periodType === 'weekly') {
    const wk = getWeekRange(referenceDateStr, firstDayOfWeek);
    return { start: wk.start, end: wk.end, periodKey: wk.weekKey };
  }
  if (periodType === 'yearly') {
    const yr = getYearRange(dt.getFullYear());
    return { start: yr.start, end: yr.end, periodKey: `Y:${yr.yearKey}` };
  }
  const mo = getMonthRange(dt.getFullYear(), dt.getMonth());
  return { start: mo.start, end: mo.end, periodKey: `M:${mo.monthKey}` };
}

export function getPreviousBudgetPeriodRange(
  periodType: BudgetPeriodType,
  referenceDateStr: string,
  firstDayOfWeek: FirstDayOfWeek,
): { start: string; end: string; periodKey: string } {
  const dt = parseLocalDate(referenceDateStr);
  if (periodType === 'weekly') {
    const prevRef = addDays(referenceDateStr, -7);
    return getBudgetPeriodRange('weekly', prevRef, firstDayOfWeek);
  }
  if (periodType === 'yearly') {
    const prevYear = new Date(dt.getFullYear() - 1, 0, 15);
    return getBudgetPeriodRange('yearly', toLocalDateString(prevYear), firstDayOfWeek);
  }
  const prevMonth = new Date(dt.getFullYear(), dt.getMonth() - 1, 15);
  return getBudgetPeriodRange('monthly', toLocalDateString(prevMonth), firstDayOfWeek);
}
