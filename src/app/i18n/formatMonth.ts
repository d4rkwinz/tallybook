import type { Language } from '../../shared/rules/language';
import type { CalendarMonth } from '../../platform/clock';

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

export function formatMonth({ year, month }: CalendarMonth, language: Language): string {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`month must be an integer from 1 to 12, got ${month}`);
  }
  if (language === 'vi') {
    return `Tháng ${month}, ${year}`;
  }
  return `${ENGLISH_MONTH_NAMES[month - 1]} ${year}`;
}
