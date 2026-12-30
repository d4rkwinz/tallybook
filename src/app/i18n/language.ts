import type { DeviceLanguageCode } from '../../platform/locale';
import { LANGUAGES } from '../../shared/rules/language';
import type { Language } from '../../shared/rules/language';

export const FALLBACK_LANGUAGE: Language = 'en';

function asLanguage(code: DeviceLanguageCode): Language | undefined {
  const normalized = code?.toLowerCase();
  return LANGUAGES.find((language) => language === normalized);
}

export function resolveLanguage(deviceLanguageCodes: readonly DeviceLanguageCode[]): Language {
  for (const code of deviceLanguageCodes) {
    const language = asLanguage(code);
    if (language) {
      return language;
    }
  }
  return FALLBACK_LANGUAGE;
}
