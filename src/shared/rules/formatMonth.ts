import type { Language } from './language';
import { type LocalMonth, parseLocalMonth } from './localDate';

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

export function formatMonth(value: LocalMonth, language: Language): string {
  if (!parseLocalMonth(value).ok) {
    throw new RangeError(`month must be a valid YYYY-MM month, got ${value}`);
  }
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  if (language === 'vi') {
    return `Tháng ${month}, ${year}`;
  }
  return `${ENGLISH_MONTH_NAMES[month - 1]} ${year}`;
}
