export const LANGUAGES = ['vi', 'en'] as const;

export type Language = (typeof LANGUAGES)[number];

export const FALLBACK_LANGUAGE: Language = 'en';

export type DeviceLanguageCode = string | null | undefined;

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
