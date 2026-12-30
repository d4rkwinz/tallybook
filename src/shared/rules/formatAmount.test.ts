import { DEFAULT_AMOUNT_CEILING, parseAmount } from './amount';
import { formatAmountDigits } from './formatAmount';
import type { Language } from './language';

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  const next32 = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  return () => (next32() * 2 ** 21 + (next32() >>> 11)) / 2 ** 53;
}

function seededAmounts(count: number, seed: number): number[] {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => {
    const digits = 1 + Math.floor(random() * 10);
    const value = Math.floor(random() * 10 ** digits);
    return Math.min(Math.max(value, 1), DEFAULT_AMOUNT_CEILING);
  });
}

const OTHER: Readonly<Record<Language, Language>> = { vi: 'en', en: 'vi' };

describe('formatAmountDigits', () => {
  it('groups digits per language and rejects an invalid value', () => {
    expect([1234567, 9999999999, 0].map((value) => formatAmountDigits(value, 'vi'))).toEqual([
      '1.234.567',
      '9.999.999.999',
      '0',
    ]);
    expect([1234567, 9999999999, 0].map((value) => formatAmountDigits(value, 'en'))).toEqual([
      '1,234,567',
      '9,999,999,999',
      '0',
    ]);
    for (const value of [-1, 1.5, 2 ** 53]) {
      expect(() => formatAmountDigits(value, 'vi')).toThrow(RangeError);
      expect(() => formatAmountDigits(value, 'en')).toThrow(RangeError);
    }
  });

  it('round-trips in one language and is rejected in the other', () => {
    const fixed = [1, 999, 1000, 1234567, 9999999999];
    const seeded = seededAmounts(200, 20270521);
    expect(seeded).toHaveLength(200);
    expect(seeded.filter((value) => value >= 1000).length).toBeGreaterThan(100);
    expect(seeded.some((value) => value < 1000)).toBe(true);

    const failures: string[] = [];
    for (const value of [...fixed, ...seeded]) {
      for (const language of ['vi', 'en'] as const) {
        const text = formatAmountDigits(value, language);
        const same = parseAmount(text, language);
        if (!same.ok || same.value !== value) {
          failures.push(`${language} ${text} -> ${JSON.stringify(same)}`);
        }
        const other = parseAmount(text, OTHER[language]);
        if (value >= 1000 && other.ok) {
          failures.push(`${OTHER[language]} accepted ${text} as ${other.value}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });
});
