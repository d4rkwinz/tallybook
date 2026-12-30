import { getCalendars, useLocales } from 'expo-localization';

export type DeviceLanguageCode = string | null | undefined;

export function useDeviceLanguageCodes(): DeviceLanguageCode[] {
  return useLocales().map((locale) => locale.languageCode);
}

export function deviceTimeZone(): string | undefined {
  return getCalendars()[0]?.timeZone ?? undefined;
}
