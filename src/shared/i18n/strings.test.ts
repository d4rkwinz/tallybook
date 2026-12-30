import { LANGUAGES } from '../rules/language';
import { strings } from './strings';

describe('strings', () => {
  it('has the same non-empty keys in Vietnamese and English', () => {
    const viKeys = Object.keys(strings.vi).sort();
    const enKeys = Object.keys(strings.en).sort();

    expect(viKeys.length).toBeGreaterThan(0);
    expect(enKeys).toEqual(viKeys);
    for (const language of LANGUAGES) {
      for (const value of Object.values(strings[language])) {
        expect(typeof value).toBe('string');
        expect(value.trim()).not.toBe('');
      }
    }
  });

  it('names the app Sổ Kỳ in Vietnamese and Tallybook in English', () => {
    expect(strings.vi.appName).toBe('Sổ Kỳ');
    expect(strings.en.appName).toBe('Tallybook');
  });

  it('holds the empty Ledger copy for each language', () => {
    expect(strings.vi.spent).toBe('Đã chi');
    expect(strings.vi.emptyHistory).toBe('Không có giao dịch.');
    expect(strings.en.spent).toBe('Spent');
    expect(strings.en.emptyHistory).toBe('No transactions.');
  });
});
