import { checkAmount, DEFAULT_AMOUNT_CEILING, parseAmount } from './amount';
import type { Language } from './language';

const NBSP = '\u00A0';
const NARROW_NBSP = '\u202F';
const MINUS = '\u2212';
const FULL_WIDTH_1234 = '\uFF11\uFF12\uFF13\uFF14';
const FOUR_HUNDRED_NINES = '9'.repeat(400);

type Outcome = number | string;
type Row = readonly [input: string, expected: Outcome];

function outcomeOf(input: string, language: Language, ceiling?: number): Outcome {
  const result = ceiling === undefined ? parseAmount(input, language) : parseAmount(input, language, { ceiling });
  return result.ok ? result.value : result.reason;
}

function parsed(rows: readonly Row[], language: Language, ceiling?: number): Row[] {
  return rows.map(([input]) => [input, outcomeOf(input, language, ceiling)]);
}

function checked(values: readonly number[], ceiling?: number): [number, Outcome][] {
  return values.map((value) => {
    const result = ceiling === undefined ? checkAmount(value) : checkAmount(value, ceiling);
    return [value, result.ok ? result.value : result.reason];
  });
}

describe('parseAmount', () => {
  it('accepts plain and grouped digits, outer spaces and a trailing dong sign', () => {
    const vietnamese: Row[] = [
      ['1234567', 1234567],
      ['1.234.567', 1234567],
      ['45.000', 45000],
      ['45000', 45000],
      [' 45.000 ', 45000],
      [`${NBSP}45.000${NBSP}`, 45000],
      ['45.000₫', 45000],
      ['45.000 ₫', 45000],
      [`45.000${NBSP}₫`, 45000],
      [' 45.000 ₫ ', 45000],
    ];
    const english: Row[] = [
      ['1234567', 1234567],
      ['1,234,567', 1234567],
      ['45,000', 45000],
      ['45000', 45000],
      [' 45,000 ', 45000],
      [`${NBSP}45,000${NBSP}`, 45000],
      ['45,000₫', 45000],
      ['45,000 ₫', 45000],
      [`45,000${NBSP}₫`, 45000],
    ];

    expect(parsed(vietnamese, 'vi')).toEqual(vietnamese);
    expect(parsed(english, 'en')).toEqual(english);
  });

  it('never reads the grouping of the other language as an amount', () => {
    const vietnamese: Row[] = [
      ['1,234', 'fraction'],
      ['45,000', 'fraction'],
      ['1,234,567', 'malformed'],
      ['1,234.56', 'malformed'],
    ];
    const english: Row[] = [
      ['1.234', 'fraction'],
      ['45.000', 'fraction'],
      ['1.234.567', 'malformed'],
      ['1.234,56', 'malformed'],
    ];

    expect(parsed(vietnamese, 'vi')).toEqual(vietnamese);
    expect(parsed(english, 'en')).toEqual(english);
  });

  it('rejects malformed input', () => {
    const vietnamese: Row[] = [
      ['1.23.456', 'malformed'],
      ['1234.567', 'malformed'],
      ['12.3456', 'malformed'],
      ['.123', 'malformed'],
      ['123.', 'malformed'],
      ['1..234', 'malformed'],
      ['0.000', 'malformed'],
      ['0123', 'malformed'],
      ['045.000', 'malformed'],
      ['00.000', 'malformed'],
      ['1 234 567', 'malformed'],
      [`1${NBSP}234${NBSP}567`, 'malformed'],
      [`1${NARROW_NBSP}234`, 'malformed'],
      [FULL_WIDTH_1234, 'malformed'],
      ['abc', 'malformed'],
      ['12a', 'malformed'],
      ['₫', 'malformed'],
      ['₫45.000', 'malformed'],
      ['45.000₫₫', 'malformed'],
      ['45.000đ', 'malformed'],
      ['45.000 VND', 'malformed'],
      ['45.000\t', 'malformed'],
      ['45.000\n', 'malformed'],
    ];
    const english: Row[] = [
      ['1,23,456', 'malformed'],
      ['1234,567', 'malformed'],
      ['12,3456', 'malformed'],
      [',123', 'malformed'],
      ['123,', 'malformed'],
      ['1,,234', 'malformed'],
      ['0,000', 'malformed'],
      ['0123', 'malformed'],
      ['045,000', 'malformed'],
      ['1 234', 'malformed'],
      [`1${NBSP}234`, 'malformed'],
      [FULL_WIDTH_1234, 'malformed'],
      ['abc', 'malformed'],
      ['12a', 'malformed'],
      ['₫', 'malformed'],
      ['₫45,000', 'malformed'],
      ['45,000₫₫', 'malformed'],
      ['45,000đ', 'malformed'],
      ['45,000 VND', 'malformed'],
      ['45,000\t', 'malformed'],
      ['45,000\n', 'malformed'],
    ];

    expect(parsed(vietnamese, 'vi')).toEqual(vietnamese);
    expect(parsed(english, 'en')).toEqual(english);
  });

  it('gives one reason in the documented order', () => {
    const vietnamese: Row[] = [
      ['', 'empty'],
      ['   ', 'empty'],
      [NBSP, 'empty'],
      ['0', 'zero'],
      ['000', 'zero'],
      ['0 ₫', 'zero'],
      ['-45.000', 'sign'],
      ['+45.000', 'sign'],
      [`${MINUS}45.000`, 'sign'],
      [' -45.000 ₫', 'sign'],
      ['1e6', 'exponent'],
      ['1E6', 'exponent'],
      [' 1e6 ₫', 'exponent'],
      ['1,5', 'fraction'],
      ['0,5', 'fraction'],
      ['45.000,00', 'fraction'],
      [' 45.000,00 ₫', 'fraction'],
    ];
    const english: Row[] = [
      ['', 'empty'],
      ['   ', 'empty'],
      [NBSP, 'empty'],
      ['0', 'zero'],
      ['000', 'zero'],
      ['0 ₫', 'zero'],
      ['-45,000', 'sign'],
      ['+45,000', 'sign'],
      [`${MINUS}45,000`, 'sign'],
      [' -45,000 ₫', 'sign'],
      ['1e6', 'exponent'],
      ['1E6', 'exponent'],
      [' 1e6 ₫', 'exponent'],
      ['1.5', 'fraction'],
      ['45,000.00', 'fraction'],
      [' 45,000.00 ₫', 'fraction'],
    ];

    expect(parsed(vietnamese, 'vi')).toEqual(vietnamese);
    expect(parsed(english, 'en')).toEqual(english);
  });

  it('applies the default and a given ceiling', () => {
    expect(DEFAULT_AMOUNT_CEILING).toBe(9_999_999_999);

    const vietnamese: Row[] = [
      ['9999999999', 9999999999],
      ['9.999.999.999', 9999999999],
      ['10000000000', 'too-large'],
      ['10.000.000.000', 'too-large'],
      [FOUR_HUNDRED_NINES, 'too-large'],
    ];
    const english: Row[] = [
      ['9999999999', 9999999999],
      ['9,999,999,999', 9999999999],
      ['10000000000', 'too-large'],
      ['10,000,000,000', 'too-large'],
      [FOUR_HUNDRED_NINES, 'too-large'],
    ];
    expect(parsed(vietnamese, 'vi')).toEqual(vietnamese);
    expect(parsed(english, 'en')).toEqual(english);

    const ceiling500: Row[] = [
      ['500', 500],
      ['501', 'too-large'],
    ];
    const ceilingMaxSafe: Row[] = [
      ['9007199254740991', 9007199254740991],
      ['9007199254740992', 'too-large'],
    ];
    for (const language of ['vi', 'en'] as const) {
      expect(parsed(ceiling500, language, 500)).toEqual(ceiling500);
      expect(parsed(ceilingMaxSafe, language, Number.MAX_SAFE_INTEGER)).toEqual(ceilingMaxSafe);
    }

    const invalidCeilings = [0, -1, 1.5, Number.NaN, 2 ** 53];
    for (const ceiling of invalidCeilings) {
      expect(() => parseAmount('1', 'vi', { ceiling })).toThrow(RangeError);
      expect(() => parseAmount('1', 'en', { ceiling })).toThrow(RangeError);
      expect(() => checkAmount(1, ceiling)).toThrow(RangeError);
    }

    expect(checked([1, 9999999999, 10000000000, 0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])).toEqual([
      [1, 1],
      [9999999999, 9999999999],
      [10000000000, 'too-large'],
      [0, 'zero'],
      [-1, 'negative'],
      [1.5, 'not-safe-integer'],
      [Number.NaN, 'not-safe-integer'],
      [Number.POSITIVE_INFINITY, 'not-safe-integer'],
      [2 ** 53, 'not-safe-integer'],
    ]);
    expect(checked([500, 501], 500)).toEqual([
      [500, 500],
      [501, 'too-large'],
    ]);
  });

  it('applies the reason order and blank forms', () => {
    const shared: Row[] = [
      ['-0', 'sign'],
      ['-1e6', 'sign'],
      ['-99999999999', 'sign'],
      ['0e0', 'exponent'],
      ['10000000000e1', 'exponent'],
      ['000', 'zero'],
      [' ₫ ', 'malformed'],
      [NBSP, 'empty'],
    ];
    const vietnamese: Row[] = [
      ...shared,
      ['-1,5', 'sign'],
      ['0,0', 'fraction'],
      ['0,5', 'fraction'],
      ['10000000000,5', 'fraction'],
    ];
    const english: Row[] = [
      ...shared,
      ['-1.5', 'sign'],
      ['0.0', 'fraction'],
      ['0.5', 'fraction'],
      ['10000000000.5', 'fraction'],
    ];

    expect(parsed(vietnamese, 'vi')).toEqual(vietnamese);
    expect(parsed(english, 'en')).toEqual(english);
    expect(checked([-1.5, Number.NEGATIVE_INFINITY])).toEqual([
      [-1.5, 'not-safe-integer'],
      [Number.NEGATIVE_INFINITY, 'not-safe-integer'],
    ]);
  });
  it('reads a long paste of spaces without a slowdown', () => {
    const spaces = ' '.repeat(50_000);
    const nbsps = NBSP.repeat(50_000);
    const generousBoundMs = 1_000;
    const cases: [Language, string, Outcome][] = [
      ['vi', `1${spaces}1`, 'malformed'],
      ['vi', `1${spaces}1 ₫`, 'malformed'],
      ['vi', `1${spaces}1₫`, 'malformed'],
      ['vi', `1${nbsps}₫`, 1],
      ['vi', `${spaces}45.000${spaces}₫${spaces}`, 45000],
      ['en', `1${spaces}1`, 'malformed'],
      ['en', `1${nbsps}1 ₫`, 'malformed'],
      ['en', `${nbsps}45,000${spaces}`, 45000],
    ];

    for (const [language, input, expected] of cases) {
      const started = performance.now();
      const outcome = outcomeOf(input, language);
      const elapsedMs = performance.now() - started;
      expect([input.length, outcome]).toEqual([input.length, expected]);
      expect(elapsedMs).toBeLessThan(generousBoundMs);
    }
  });
});
