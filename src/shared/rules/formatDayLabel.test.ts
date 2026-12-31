import { formatDayLabel } from './formatDayLabel';
import type { LocalDate } from './localDate';

const day = (text: string) => text as LocalDate;

function both(date: string, today: string): [string, string] {
  return [formatDayLabel(day(date), day(today), 'vi'), formatDayLabel(day(date), day(today), 'en')];
}

describe('formatDayLabel', () => {
  it('labels today, yesterday and other days in both languages', () => {
    expect(both('2027-05-21', '2027-05-21')).toEqual(['Hôm nay', 'Today']);
    expect(both('2027-05-20', '2027-05-21')).toEqual(['Hôm qua', 'Yesterday']);
    expect(both('2027-05-19', '2027-05-21')).toEqual(['19 tháng 5', 'May 19']);

    // Across a month and a year boundary.
    expect(both('2027-04-30', '2027-05-01')).toEqual(['Hôm qua', 'Yesterday']);
    expect(both('2026-12-31', '2027-01-01')).toEqual(['Hôm qua', 'Yesterday']);
    expect(both('2026-12-30', '2027-01-01')).toEqual(['30 tháng 12', 'December 30']);
    expect(both('2028-02-29', '2028-03-01')).toEqual(['Hôm qua', 'Yesterday']);
    expect(both('2027-02-28', '2027-03-01')).toEqual(['Hôm qua', 'Yesterday']);

    // The same day of the month in another month or year is neither today nor yesterday.
    expect(both('2026-05-21', '2027-05-21')).toEqual(['21 tháng 5', 'May 21']);
    expect(both('2027-04-20', '2027-05-21')).toEqual(['20 tháng 4', 'April 20']);
    expect(both('2027-04-21', '2027-05-21')).toEqual(['21 tháng 4', 'April 21']);

    // No leading zero; the full English month name, as formatMonth uses.
    expect(both('2027-05-05', '2027-05-21')).toEqual(['5 tháng 5', 'May 5']);
    expect(both('2027-09-09', '2027-12-31')).toEqual(['9 tháng 9', 'September 9']);
    expect(both('2026-12-31', '2027-05-21')).toEqual(['31 tháng 12', 'December 31']);

    // A date after today (as after a zone change) gets the plain label.
    expect(both('2027-05-22', '2027-05-21')).toEqual(['22 tháng 5', 'May 22']);
    expect(both('2027-06-01', '2027-05-31')).toEqual(['1 tháng 6', 'June 1']);

    // An invalid date throws, for the date and for today.
    expect(() => formatDayLabel(day('2027-05-32'), day('2027-05-21'), 'vi')).toThrow(RangeError);
    expect(() => formatDayLabel(day('2027-02-29'), day('2027-05-21'), 'en')).toThrow(RangeError);
    expect(() => formatDayLabel(day('2027-05-21'), day('21/05/2027'), 'en')).toThrow(RangeError);
  });
});
