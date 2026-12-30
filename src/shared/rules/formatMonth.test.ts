import { formatMonth } from './formatMonth';
import type { LocalMonth } from './localDate';

function month(text: string): LocalMonth {
  return text as LocalMonth;
}

describe('formatMonth', () => {
  it('formats December 2026 in each language', () => {
    expect(formatMonth(month('2026-12'), 'vi')).toBe('Tháng 12, 2026');
    expect(formatMonth(month('2026-12'), 'en')).toBe('December 2026');
  });

  it('formats May 2027 in each language', () => {
    expect(formatMonth(month('2027-05'), 'vi')).toBe('Tháng 5, 2027');
    expect(formatMonth(month('2027-05'), 'en')).toBe('May 2027');
  });

  it('formats January in each language', () => {
    expect(formatMonth(month('2027-01'), 'vi')).toBe('Tháng 1, 2027');
    expect(formatMonth(month('2027-01'), 'en')).toBe('January 2027');
  });

  it('names all 12 months in both languages and rejects others', () => {
    const months = Array.from({ length: 12 }, (_, index) => month(`2027-${String(index + 1).padStart(2, '0')}`));

    expect(months.map((value) => formatMonth(value, 'vi'))).toEqual(
      Array.from({ length: 12 }, (_, index) => `Tháng ${index + 1}, 2027`),
    );
    expect(months.map((value) => formatMonth(value, 'en'))).toEqual([
      'January 2027',
      'February 2027',
      'March 2027',
      'April 2027',
      'May 2027',
      'June 2027',
      'July 2027',
      'August 2027',
      'September 2027',
      'October 2027',
      'November 2027',
      'December 2027',
    ]);
    for (const language of ['vi', 'en'] as const) {
      expect(() => formatMonth(month('2027-00'), language)).toThrow(RangeError);
      expect(() => formatMonth(month('2027-13'), language)).toThrow(RangeError);
      expect(() => formatMonth(month('2027-5'), language)).toThrow(RangeError);
    }
  });
});
