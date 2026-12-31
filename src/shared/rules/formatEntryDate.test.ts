import { formatPlainDay } from './formatDayLabel';
import { formatEntryDate } from './formatEntryDate';
import type { LocalDate } from './localDate';

const d = (value: string) => value as LocalDate;

describe('formatEntryDate', () => {
  it('keeps the accepted date text and adds another year', () => {
    expect(formatEntryDate(d('2027-05-21'), d('2027-05-21'), 'vi')).toBe('Hôm nay, 21 tháng 5');
    expect(formatEntryDate(d('2027-05-21'), d('2027-05-21'), 'en')).toBe('Today, May 21');
    expect(formatEntryDate(d('2026-12-30'), d('2027-05-21'), 'vi')).toBe('30 tháng 12, 2026');
    expect(formatEntryDate(d('2026-12-30'), d('2027-05-21'), 'en')).toBe('December 30, 2026');
    // The accepted text of record-entry-form for yesterday and another day of the year.
    expect(formatEntryDate(d('2027-05-31'), d('2027-06-01'), 'vi')).toBe('Hôm qua, 31 tháng 5');
    expect(formatEntryDate(d('2027-05-31'), d('2027-06-01'), 'en')).toBe('Yesterday, May 31');
    expect(formatEntryDate(d('2027-04-30'), d('2027-05-21'), 'vi')).toBe('30 tháng 4');
    // Yesterday in another year keeps its name and gains the year.
    expect(formatEntryDate(d('2026-12-31'), d('2027-01-01'), 'vi')).toBe('Hôm qua, 31 tháng 12, 2026');
    expect(formatEntryDate(d('2026-12-31'), d('2027-01-01'), 'en')).toBe('Yesterday, December 31, 2026');
    expect(formatPlainDay(d('2027-04-30'), 'en')).toBe('April 30');
    expect(() => formatEntryDate(d('2027-02-30'), d('2027-05-21'), 'vi')).toThrow(RangeError);
  });
});
