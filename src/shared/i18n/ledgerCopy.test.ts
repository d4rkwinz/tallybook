import { ledgerCopy, type LedgerCopy } from './ledgerCopy';

const KEYS: readonly (keyof LedgerCopy)[] = [
  'opening',
  'reading',
  'failed',
  'tooNew',
  'closed',
  'readError',
  'storedValueProblem',
  'overflow',
  'retry',
  'income',
  'kindGroup',
];
const ERRORS: readonly (keyof LedgerCopy)[] = ['failed', 'tooNew', 'closed', 'readError', 'storedValueProblem', 'overflow'];
const VIETNAMESE_MARKS = /[àáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ]/i;

describe('ledgerCopy', () => {
  it('has every state message in both languages, distinct', () => {
    expect(Object.keys(ledgerCopy.vi).sort()).toEqual([...KEYS].sort());
    expect(Object.keys(ledgerCopy.en).sort()).toEqual([...KEYS].sort());
    for (const key of KEYS) {
      expect(ledgerCopy.vi[key].trim()).not.toBe('');
      expect(ledgerCopy.en[key].trim()).not.toBe('');
      expect(ledgerCopy.vi[key]).not.toBe(ledgerCopy.en[key]);
      expect(ledgerCopy.vi[key]).toMatch(VIETNAMESE_MARKS);
    }
    for (const language of ['vi', 'en'] as const) {
      const errors = ERRORS.map((key) => ledgerCopy[language][key]);
      expect(new Set(errors).size).toBe(ERRORS.length);
    }
    expect([ledgerCopy.vi.opening, ledgerCopy.en.opening]).toEqual(['Đang mở sổ…', 'Opening your ledger…']);
    expect([ledgerCopy.vi.reading, ledgerCopy.en.reading]).toEqual(['Đang đọc tháng…', 'Reading this month…']);
    expect([ledgerCopy.vi.income, ledgerCopy.en.income]).toEqual(['Đã thu', 'Income']);
    expect([ledgerCopy.vi.retry, ledgerCopy.en.retry]).toEqual(['Thử lại', 'Try again']);
  });
});
