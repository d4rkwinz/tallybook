import type { LocalMonth } from '../app/i18n/formatMonth';

export function currentLocalMonth(now: Date = new Date()): LocalMonth {
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}
