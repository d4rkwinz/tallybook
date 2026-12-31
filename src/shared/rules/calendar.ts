import { parseLocalDate, parseLocalMonth, type LocalDate, type LocalMonth } from './localDate';

// The days of a month for the kit's calendar, by integer arithmetic over the
// proleptic Gregorian calendar (0001-01 to 9999-12). Weekdays count from
// Monday 0 to Sunday 6, the order of the calendar's columns.

export type CalendarMonth = {
  /** The number of days of the month. */
  readonly days: number;
  /** The weekday of the 1st, Monday 0 to Sunday 6. */
  readonly firstWeekday: number;
};

function isLeap(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

function daysIn(year: number, month: number): number {
  return month === 2 && isLeap(year) ? 29 : MONTH_DAYS[month - 1]!;
}

/** Days from 0001-01-01 (day 0, a Monday) to the given day. */
function dayNumber(year: number, month: number, day: number): number {
  const y = year - 1;
  let days = y * 365 + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400);
  for (let m = 1; m < month; m += 1) days += daysIn(year, m);
  return days + day - 1;
}

export function weekdayOf(date: LocalDate): number {
  if (!parseLocalDate(date).ok) {
    throw new RangeError(`date must be a valid YYYY-MM-DD local date, got ${date}`);
  }
  return dayNumber(Number(date.slice(0, 4)), Number(date.slice(5, 7)), Number(date.slice(8, 10))) % 7;
}

export function calendarMonth(month: LocalMonth): CalendarMonth {
  if (!parseLocalMonth(month).ok) {
    throw new RangeError(`month must be a valid YYYY-MM month, got ${month}`);
  }
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  return { days: daysIn(year, monthNumber), firstWeekday: dayNumber(year, monthNumber, 1) % 7 };
}
