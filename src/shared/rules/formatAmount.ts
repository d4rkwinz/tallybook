import type { Language } from './language';

const GROUPING_MARK: Readonly<Record<Language, string>> = { vi: '.', en: ',' };

export function formatAmountDigits(value: number, language: Language): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`amount must be a non-negative safe integer, got ${value}`);
  }
  const digits = String(value);
  const groups: string[] = [];
  for (let end = digits.length; end > 0; end -= 3) {
    groups.unshift(digits.slice(Math.max(0, end - 3), end));
  }
  return groups.join(GROUPING_MARK[language]);
}
