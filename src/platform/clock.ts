import { type LocalMonth, parseLocalMonth } from '../shared/rules/localDate';

export function currentLocalMonth(now: Date = new Date()): LocalMonth {
  const text = `${String(now.getFullYear()).padStart(4, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const result = parseLocalMonth(text);
  if (!result.ok) {
    throw new RangeError(`the local clock is outside the supported years: ${text}`);
  }
  return result.value;
}
