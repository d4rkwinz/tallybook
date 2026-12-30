import { CATEGORY_CODES } from '../rules/entry';
import { LANGUAGES } from '../rules/language';
import { entryCopy } from './entryCopy';

describe('entryCopy', () => {
  it('holds the category and kind names in Vietnamese and English', () => {
    expect(entryCopy.vi).toEqual({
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
    });
    expect(entryCopy.en).toEqual({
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
    });
    for (const language of LANGUAGES) {
      expect(Object.keys(entryCopy[language].categories).sort()).toEqual([...CATEGORY_CODES].sort());
      for (const value of [entryCopy[language].expense, entryCopy[language].income, ...Object.values(entryCopy[language].categories)]) {
        expect(value.trim()).not.toBe('');
      }
    }
  });
});
