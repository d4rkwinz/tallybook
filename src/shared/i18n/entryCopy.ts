import type { CategoryCode } from '../rules/entry';
import type { Language } from '../rules/language';

export type EntryCopy = {
  readonly expense: string;
  readonly income: string;
  readonly categories: Readonly<Record<CategoryCode, string>>;
};

export const entryCopy: Readonly<Record<Language, EntryCopy>> = {
  vi: {
    expense: 'Chi',
    income: 'Thu',
    categories: {
      food: 'Ăn uống',
      shopping: 'Mua sắm',
      transport: 'Di chuyển',
      household: 'Sinh hoạt',
      entertainment: 'Giải trí',
      other: 'Khác',
      income: 'Thu nhập',
    },
  },
  en: {
    expense: 'Expense',
    income: 'Income',
    categories: {
      food: 'Food',
      shopping: 'Shopping',
      transport: 'Transport',
      household: 'Household',
      entertainment: 'Entertainment',
      other: 'Other',
      income: 'Income',
    },
  },
};

/** The name of the category picker's radio group; kept out of EntryCopy, whose shape the copy test pins. */
export const categoryGroupCopy: Readonly<Record<Language, string>> = {
  vi: 'Danh mục',
  en: 'Category',
};
