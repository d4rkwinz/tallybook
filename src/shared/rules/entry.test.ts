import {
  CATEGORY_CODES,
  checkCategoryForKind,
  checkDescription,
  checkEntryKind,
  countDescriptionCharacters,
  DESCRIPTION_MAX_CHARACTERS,
  ENTRY_KINDS,
  INCOME_CATEGORY,
} from './entry';

function outcome(result: { ok: true; value: unknown } | { ok: false; reason: string }): unknown {
  return result.ok ? result.value : result.reason;
}

describe('entry rules', () => {
  it('accepts the two kinds and the seven category codes only', () => {
    expect(ENTRY_KINDS).toEqual(['expense', 'income']);
    expect(['expense', 'income', 'transfer', '', 'Expense'].map((kind) => outcome(checkEntryKind(kind)))).toEqual([
      'expense',
      'income',
      'unknown-kind',
      'unknown-kind',
      'unknown-kind',
    ]);

    expect(CATEGORY_CODES).toEqual(['food', 'shopping', 'transport', 'household', 'entertainment', 'other', 'income']);
    expect(INCOME_CATEGORY).toBe('income');

    for (const kind of ENTRY_KINDS) {
      expect(['travel', '', 'Food'].map((code) => outcome(checkCategoryForKind(kind, code)))).toEqual([
        'unknown-category',
        'unknown-category',
        'unknown-category',
      ]);
    }
    expect(
      ['food', 'shopping', 'transport', 'household', 'entertainment', 'other'].map((code) =>
        outcome(checkCategoryForKind('expense', code)),
      ),
    ).toEqual(['food', 'shopping', 'transport', 'household', 'entertainment', 'other']);
  });

  it('pairs the income category with income entries only', () => {
    expect([
      outcome(checkCategoryForKind('income', 'income')),
      outcome(checkCategoryForKind('expense', 'food')),
      outcome(checkCategoryForKind('income', 'food')),
      outcome(checkCategoryForKind('expense', 'income')),
    ]).toEqual(['income', 'food', 'category-kind-mismatch', 'category-kind-mismatch']);
  });

  it('limits a description to 100 code points after NFC without changing it', () => {
    expect(DESCRIPTION_MAX_CHARACTERS).toBe(100);

    const nfdLetter = 'e\u0302\u0323';
    const cases: [string, number, string][] = [
      ['a'.repeat(100), 100, 'ok'],
      ['a'.repeat(101), 101, 'too-long'],
      [nfdLetter.repeat(100), 100, 'ok'],
      ['😀'.repeat(100), 100, 'ok'],
      ['😀'.repeat(101), 101, 'too-long'],
      [` ${'a'.repeat(99)} `, 101, 'too-long'],
      ['', 0, 'ok'],
    ];

    expect(
      cases.map(([text]) => {
        const result = checkDescription(text);
        return [text, countDescriptionCharacters(text), result.ok ? 'ok' : result.reason];
      }),
    ).toEqual(cases);
    for (const [text] of cases) {
      const result = checkDescription(text);
      expect(result.text).toBe(text);
    }
  });
});
