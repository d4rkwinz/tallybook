import { useLocales } from 'expo-localization';

import type { DeviceLanguageCode } from '../app/i18n/language';

export function useDeviceLanguageCodes(): DeviceLanguageCode[] {
  return useLocales().map((locale) => locale.languageCode);
}
