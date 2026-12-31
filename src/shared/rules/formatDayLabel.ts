import type { Language } from './language';
import { type LocalDate, monthOf, parseLocalDate, previousMonth } from './localDate';

// The day header of the Ledger, as the approved prototype labels it: today and
// yesterday by name, any other day by its day and month, without a year (the
// month label carries the year). Dates are compared whole, never by the day
// number alone.

const ENGLISH_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const NAMED_DAYS: Readonly<Record<Language, { today: string; yesterday: string }>> = {
  vi: { today: 'Hôm nay', yesterday: 'Hôm qua' },
  en: { today: 'Today', yesterday: 'Yesterday' },
};

function checked(value: LocalDate, what: string): LocalDate {
  if (!parseLocalDate(value).ok) {
    throw new RangeError(`${what} must be a valid YYYY-MM-DD local date, got ${value}`);
  }
  return value;
}

/** The day before a valid local date, or null before the first supported day. */
function dayBefore(value: LocalDate): LocalDate | null {
  const dayNumber = Number(value.slice(8, 10));
  if (dayNumber > 1) {
    return `${value.slice(0, 8)}${String(dayNumber - 1).padStart(2, '0')}` as LocalDate;
  }
  let month;
  try {
    month = previousMonth(monthOf(value));
  } catch {
    return null;
  }
  for (const last of ['31', '30', '29', '28']) {
    const candidate = `${month}-${last}`;
    if (parseLocalDate(candidate).ok) {
      return candidate as LocalDate;
    }
  }
  return null;
}

export function formatDayLabel(date: LocalDate, today: LocalDate, language: Language): string {
  checked(date, 'date');
  checked(today, 'today');
  if (date === today) {
    return NAMED_DAYS[language].today;
  }
  if (date === dayBefore(today)) {
    return NAMED_DAYS[language].yesterday;
  }
  return formatPlainDay(date, language);
}

/** The day and month without a year: "30 tháng 4" / "April 30". */
export function formatPlainDay(date: LocalDate, language: Language): string {
  checked(date, 'date');
  const month = Number(date.slice(5, 7));
  const dayNumber = Number(date.slice(8, 10));
  return language === 'vi' ? `${dayNumber} tháng ${month}` : `${ENGLISH_MONTH_NAMES[month - 1]} ${dayNumber}`;
}
