import { FALLBACK_LANGUAGE, resolveLanguage } from './language';

describe('resolveLanguage', () => {
  it('uses Vietnamese for a Vietnamese device and English for an English device', () => {
    expect(resolveLanguage(['vi'])).toBe('vi');
    expect(resolveLanguage(['en'])).toBe('en');
  });

  it('uses English for any other device language', () => {
    expect(FALLBACK_LANGUAGE).toBe('en');
    expect(resolveLanguage(['fr'])).toBe('en');
    expect(resolveLanguage([null])).toBe('en');
    expect(resolveLanguage([])).toBe('en');
  });

  it('resolves [fr-FR, vi-VN] to the language of the launcher name', () => {
    expect(resolveLanguage(['fr', 'vi'])).toBe('vi');
  });

  it('takes the first supported entry in device order', () => {
    expect(resolveLanguage(['vi', 'en'])).toBe('vi');
    expect(resolveLanguage(['en', 'vi'])).toBe('en');
    expect(resolveLanguage([null, 'vi'])).toBe('vi');
  });

  it('matches language codes without regard to case', () => {
    expect(resolveLanguage(['VI'])).toBe('vi');
    expect(resolveLanguage(['En'])).toBe('en');
  });
});
