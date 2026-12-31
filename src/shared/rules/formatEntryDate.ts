import { formatDayLabel, formatPlainDay } from './formatDayLabel';
import type { Language } from './language';
import type { LocalDate } from './localDate';

// The date part of the form's date text ("Hôm nay, 21 tháng 5" / "Today, May 21"),
// the accepted text of record-entry-form. A day in another year than today gains
// the year (D9), so a day of last December never reads as this December. The
// prefix ("Ngày" in Vietnamese) stays in entryFormCopy.datePrefix.

export function formatEntryDate(date: LocalDate, today: LocalDate, language: Language): string {
  const label = formatDayLabel(date, today, language);
  const plain = formatPlainDay(date, language);
  const base = label === plain ? plain : `${label}, ${plain}`;
  return date.slice(0, 4) === today.slice(0, 4) ? base : `${base}, ${Number(date.slice(0, 4))}`;
}
