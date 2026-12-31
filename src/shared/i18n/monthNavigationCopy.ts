import type { Language } from '../rules/language';

// The names of the Ledger's month buttons. They are accessible names only: the
// buttons show the glyphs ‹ and ›, and the names never render as text.

export type MonthNavigationCopy = { readonly previous: string; readonly next: string };

export const monthNavigationCopy: Readonly<Record<Language, MonthNavigationCopy>> = {
  vi: { previous: 'Tháng trước', next: 'Tháng sau' },
  en: { previous: 'Previous month', next: 'Next month' },
};
