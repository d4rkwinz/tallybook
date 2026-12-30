export type LocalDate = string & { readonly __brand: 'LocalDate' };

export type LocalMonth = string & { readonly __brand: 'LocalMonth' };

export type LocalDateError = 'malformed' | 'invalid-date';

export type ParseResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly reason: LocalDateError };

export type EntryDateResult = { readonly ok: true; readonly value: LocalDate } | { readonly ok: false; readonly reason: 'future' };

const DATE_FORM = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;
const MONTH_FORM = /^([0-9]{4})-([0-9]{2})$/;
const MIN_YEAR = 1;
const MAX_YEAR = 9999;

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) {
    return isLeapYear(year) ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31;
}

function formatMonthKey(year: number, month: number): LocalMonth {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}` as LocalMonth;
}

export function parseLocalDate(text: string): ParseResult<LocalDate> {
  const match = DATE_FORM.exec(text);
  if (!match) {
    return { ok: false, reason: 'malformed' };
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < MIN_YEAR) {
    return { ok: false, reason: 'malformed' };
  }
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
    return { ok: false, reason: 'invalid-date' };
  }
  return { ok: true, value: text as LocalDate };
}

export function parseLocalMonth(text: string): ParseResult<LocalMonth> {
  const match = MONTH_FORM.exec(text);
  if (!match) {
    return { ok: false, reason: 'malformed' };
  }
  const [year, month] = [Number(match[1]), Number(match[2])];
  if (year < MIN_YEAR) {
    return { ok: false, reason: 'malformed' };
  }
  if (month < 1 || month > 12) {
    return { ok: false, reason: 'invalid-date' };
  }
  return { ok: true, value: text as LocalMonth };
}

function compareKeys(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}

export function compareLocalDates(a: LocalDate, b: LocalDate): number {
  return compareKeys(a, b);
}

export function compareLocalMonths(a: LocalMonth, b: LocalMonth): number {
  return compareKeys(a, b);
}

export function monthOf(date: LocalDate): LocalMonth {
  return date.slice(0, 7) as LocalMonth;
}

function monthParts(month: LocalMonth): [year: number, month: number] {
  return [Number(month.slice(0, 4)), Number(month.slice(5, 7))];
}

export function previousMonth(month: LocalMonth): LocalMonth {
  const [year, number] = monthParts(month);
  if (number > 1) {
    return formatMonthKey(year, number - 1);
  }
  if (year <= MIN_YEAR) {
    throw new RangeError(`no month before ${month}`);
  }
  return formatMonthKey(year - 1, 12);
}

export function nextMonth(month: LocalMonth): LocalMonth {
  const [year, number] = monthParts(month);
  if (number < 12) {
    return formatMonthKey(year, number + 1);
  }
  if (year >= MAX_YEAR) {
    throw new RangeError(`no month after ${month}`);
  }
  return formatMonthKey(year + 1, 1);
}

export function isFutureDate(date: LocalDate, today: LocalDate): boolean {
  return compareLocalDates(date, today) > 0;
}

export function checkEntryDate(
  date: LocalDate,
  { today, savedDate }: { readonly today: LocalDate; readonly savedDate?: LocalDate },
): EntryDateResult {
  if (date !== savedDate && isFutureDate(date, today)) {
    return { ok: false, reason: 'future' };
  }
  return { ok: true, value: date };
}
