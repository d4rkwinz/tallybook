import { formatMonth } from './formatMonth';

describe('formatMonth', () => {
  it('formats December 2026 in each language', () => {
    expect(formatMonth({ year: 2026, month: 12 }, 'vi')).toBe('Tháng 12, 2026');
    expect(formatMonth({ year: 2026, month: 12 }, 'en')).toBe('December 2026');
  });

  it('formats May 2027 in each language', () => {
    expect(formatMonth({ year: 2027, month: 5 }, 'vi')).toBe('Tháng 5, 2027');
    expect(formatMonth({ year: 2027, month: 5 }, 'en')).toBe('May 2027');
  });

  it('formats January in each language', () => {
    expect(formatMonth({ year: 2027, month: 1 }, 'vi')).toBe('Tháng 1, 2027');
    expect(formatMonth({ year: 2027, month: 1 }, 'en')).toBe('January 2027');
  });

  it('rejects a month outside 1 to 12', () => {
    expect(() => formatMonth({ year: 2027, month: 0 }, 'en')).toThrow(RangeError);
    expect(() => formatMonth({ year: 2027, month: 13 }, 'vi')).toThrow(RangeError);
    expect(() => formatMonth({ year: 2027, month: 1.5 }, 'vi')).toThrow(RangeError);
  });
});
