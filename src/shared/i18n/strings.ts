import type { Language } from '../rules/language';

export type Strings = {
  readonly appName: string;
  readonly spent: string;
  readonly emptyHistory: string;
};

export const strings: Readonly<Record<Language, Strings>> = {
  vi: {
    appName: 'Sổ Kỳ',
    spent: 'Đã chi',
    emptyHistory: 'Không có giao dịch.',
  },
  en: {
    appName: 'Tallybook',
    spent: 'Spent',
    emptyHistory: 'No transactions.',
  },
};
