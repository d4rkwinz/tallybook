import type { Language } from '../rules/language';

// The new texts of record-entry-date: the calendar "Chọn ngày", the message of a
// chosen day that has not come yet, and the advice that names the month of a
// save into another month. Draft copy: the owner reviews the wording with the
// trial build. The date text with its year is formatted by formatEntryDate.

export type EntryDateCopy = {
  readonly calendarTitle: string;
  readonly calendarCancel: string;
  /** The weekday row from Monday, hidden from accessibility. */
  readonly weekdayShort: readonly string[];
  /** The weekday names of a day cell's name, from Monday. */
  readonly weekdayLong: readonly string[];
  readonly dateFutureChosen: string;
  /** The part of the accepted advice texts that sends the person to the Ledger. */
  readonly adviceLedger: string;
  /** The same part naming a month; {month} is the formatted month. */
  readonly adviceMonth: string;
};

export const entryDateCopy: Readonly<Record<Language, EntryDateCopy>> = {
  vi: {
    calendarTitle: 'Chọn ngày',
    calendarCancel: 'Hủy',
    weekdayShort: ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'],
    weekdayLong: ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'],
    dateFutureChosen: 'Ngày này chưa tới. Hãy chọn ngày khác.',
    adviceLedger: 'rồi mở lại và xem Sổ trước khi nhập lại.',
    adviceMonth: 'rồi mở lại và xem {month} trong Sổ trước khi nhập lại.',
  },
  en: {
    calendarTitle: 'Choose a date',
    calendarCancel: 'Cancel',
    weekdayShort: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    weekdayLong: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    dateFutureChosen: 'This date has not come yet. Choose another day.',
    adviceLedger: 'open it again, and look at the Ledger before you enter it again.',
    adviceMonth: 'open it again, and look at {month} in the Ledger before you enter it again.',
  },
};

/**
 * An accepted advice text with the month named in place of the Ledger alone. The rest
 * of the text stays as it is; a text without the Ledger part is returned unchanged.
 */
export function adviceNamingMonth(text: string, month: string, language: Language): string {
  const copy = entryDateCopy[language];
  return text.replace(copy.adviceLedger, copy.adviceMonth.replace('{month}', month));
}
