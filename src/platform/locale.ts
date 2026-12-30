import { useLocales } from 'expo-localization';

export type DeviceLanguageCode = string | null | undefined;

export function useDeviceLanguageCodes(): DeviceLanguageCode[] {
  return useLocales().map((locale) => locale.languageCode);
}
