import { calendarMonth, weekdayOf } from './calendar';
import { nextMonth, type LocalDate, type LocalMonth } from './localDate';

describe('calendar rules', () => {
  it('gives weekdays and month lengths by integer arithmetic', () => {
    // Monday 0 to Sunday 6.
    const days = ['0001-01-01', '1900-03-01', '2000-02-29', '2027-05-01', '9999-12-31'] as LocalDate[];
    expect(days.map(weekdayOf)).toEqual([0, 3, 1, 5, 4]);

    const months = ['1900-02', '2000-02', '2027-02', '2027-04'] as LocalMonth[];
    expect(months.map((month) => calendarMonth(month).days)).toEqual([28, 29, 28, 30]);
    expect(calendarMonth('2027-05' as LocalMonth)).toEqual({ days: 31, firstWeekday: 5 });

    let month = '1900-01' as LocalMonth;
    while (month !== '2101-01') {
      const { days: length, firstWeekday } = calendarMonth(month);
      const next = nextMonth(month);
      if (next !== '2101-01') expect(calendarMonth(next).firstWeekday).toBe((firstWeekday + length) % 7);
      month = next;
    }
    expect(calendarMonth('9999-12' as LocalMonth).days).toBe(31);
    expect(calendarMonth('0001-01' as LocalMonth).firstWeekday).toBe(0);

    expect(() => calendarMonth('2027-13' as LocalMonth)).toThrow(RangeError);
    expect(() => weekdayOf('2027-02-30' as LocalDate)).toThrow(RangeError);
  });
});
