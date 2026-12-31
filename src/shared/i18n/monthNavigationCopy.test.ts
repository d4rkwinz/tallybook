import { monthNavigationCopy } from './monthNavigationCopy';

describe('monthNavigationCopy', () => {
  it('holds both names in both languages', () => {
    expect(monthNavigationCopy).toEqual({
      vi: { previous: 'Tháng trước', next: 'Tháng sau' },
      en: { previous: 'Previous month', next: 'Next month' },
    });
    expect(Object.keys(monthNavigationCopy.vi).sort()).toEqual(Object.keys(monthNavigationCopy.en).sort());
    for (const language of ['vi', 'en'] as const) {
      for (const name of Object.values(monthNavigationCopy[language])) expect(name.trim()).not.toBe('');
    }
  });
});
