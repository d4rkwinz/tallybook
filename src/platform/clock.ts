import type { LocalMonth } from '../shared/rules/localDate';

export function currentLocalMonth(now: Date = new Date()): LocalMonth {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}
