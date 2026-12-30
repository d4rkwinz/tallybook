import {
  checkEntryDate,
  compareLocalDates,
  compareLocalMonths,
  isFutureDate,
  type LocalDate,
  type LocalMonth,
  monthOf,
  nextMonth,
  parseLocalDate,
  parseLocalMonth,
  previousMonth,
} from './localDate';

function date(text: string): LocalDate {
  const result = parseLocalDate(text);
  if (!result.ok) {
    throw new Error(`test date ${text} is ${result.reason}`);
  }
  return result.value;
}

function month(text: string): LocalMonth {
  const result = parseLocalMonth(text);
  if (!result.ok) {
    throw new Error(`test month ${text} is ${result.reason}`);
  }
  return result.value;
}

function outcomes<T extends { ok: boolean }>(inputs: readonly string[], parse: (text: string) => T) {
  return inputs.map((input) => {
    const result = parse(input) as unknown as { ok: true; value: string } | { ok: false; reason: string };
    return [input, result.ok ? result.value : result.reason];
  });
}

describe('local dates', () => {
  it('accepts Gregorian dates and gives a reason for the rest', () => {
    const valid = ['2027-05-21', '2028-02-29', '2000-02-29', '2032-02-29', '2027-12-31', '0001-01-01', '9999-12-31'];
    const invalid = ['2027-02-29', '1900-02-29', '2100-02-29', '2027-04-31', '2027-13-01', '2027-00-10', '2027-05-00'];
    const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    const lastDays = monthLengths.map((days, index) => `2027-${String(index + 1).padStart(2, '0')}-${days}`);
    const daysAfter = monthLengths.map((days, index) => `2027-${String(index + 1).padStart(2, '0')}-${days + 1}`);
    valid.push(...lastDays, '2028-02-29');
    invalid.push(...daysAfter, '2028-02-30');
    const malformed = [
      '2027-5-21',
      '27-05-21',
      '2027/05/21',
      '2027-05-21T00:00',
      ' 2027-05-21',
      '0000-01-01',
      '10000-01-01',
      '２０２７-05-21',
    ];

    expect(outcomes([...valid, ...invalid, ...malformed], parseLocalDate)).toEqual([
      ...valid.map((input) => [input, input]),
      ...invalid.map((input) => [input, 'invalid-date']),
      ...malformed.map((input) => [input, 'malformed']),
    ]);
  });

  it('parses, orders and steps months', () => {
    expect(outcomes(['2027-05', '2027-00', '2027-13', '2027-5', '2027-05-01', '0000-01'], parseLocalMonth)).toEqual([
      ['2027-05', '2027-05'],
      ['2027-00', 'invalid-date'],
      ['2027-13', 'invalid-date'],
      ['2027-5', 'malformed'],
      ['2027-05-01', 'malformed'],
      ['0000-01', 'malformed'],
    ]);

    expect(monthOf(date('2027-05-21'))).toBe('2027-05');
    expect(previousMonth(month('2027-01'))).toBe('2026-12');
    expect(nextMonth(month('2026-12'))).toBe('2027-01');
    expect(previousMonth(month('2027-05'))).toBe('2027-04');
    expect(nextMonth(month('0999-12'))).toBe('1000-01');
    expect(() => nextMonth(month('9999-12'))).toThrow(RangeError);
    expect(() => previousMonth(month('0001-01'))).toThrow(RangeError);

    expect(compareLocalDates(date('2026-12-31'), date('2027-01-01'))).toBeLessThan(0);
    expect(compareLocalDates(date('2027-01-01'), date('2026-12-31'))).toBeGreaterThan(0);
    expect(compareLocalDates(date('2027-01-01'), date('2027-01-01'))).toBe(0);
    expect(compareLocalMonths(month('2026-12'), month('2027-01'))).toBeLessThan(0);
    expect(compareLocalMonths(month('2027-01'), month('2026-12'))).toBeGreaterThan(0);
    expect(compareLocalMonths(month('2027-01'), month('2027-01'))).toBe(0);
  });

  it('checks the future on create and on a date change only', () => {
    const today = date('2027-05-21');
    const cases: [string, string | undefined, string][] = [
      ['2027-05-22', undefined, 'future'],
      ['2027-05-21', undefined, 'ok'],
      ['2027-05-22', '2027-05-22', 'ok'],
      ['2027-05-23', '2027-05-22', 'future'],
      ['2027-05-22', '2027-05-23', 'future'],
      ['2027-05-20', '2027-05-10', 'ok'],
    ];

    expect(
      cases.map(([entryDate, savedDate]) => {
        const result = checkEntryDate(date(entryDate), {
          today,
          ...(savedDate === undefined ? {} : { savedDate: date(savedDate) }),
        });
        return [entryDate, savedDate, result.ok ? 'ok' : result.reason];
      }),
    ).toEqual(cases);

    expect(isFutureDate(date('2027-05-22'), today)).toBe(true);
    expect(isFutureDate(date('2027-05-21'), today)).toBe(false);
  });
});
