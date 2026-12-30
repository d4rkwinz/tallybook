import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { FALLBACK_LANGUAGE } from './i18n/language';
import { strings } from '../shared/i18n/strings';

const repositoryRoot = join(__dirname, '..', '..');

function readJson(relativePath: string): unknown {
  return JSON.parse(readFileSync(join(repositoryRoot, relativePath), 'utf8'));
}

type PluginEntry = string | [string, Record<string, unknown>];

type AppJson = {
  expo: {
    name: string;
    android: { package: string; allowBackup?: boolean };
    locales?: Record<string, string>;
    plugins?: PluginEntry[];
  };
};

type LocaleFile = { android?: { app_name?: string } };

const { expo } = readJson('app.json') as AppJson;

describe('app.json', () => {
  it('uses the settled application ID and names the launcher per language', () => {
    expect(expo.android.package).toBe('com.kobiqx.tallybook');
    expect(FALLBACK_LANGUAGE).toBe('en');
    expect(expo.name).toBe(strings.en.appName);
    expect(expo.locales).toEqual({ vi: './locales/vi.json' });
    const viLocale = readJson('locales/vi.json') as LocaleFile;
    expect(viLocale.android?.app_name).toBe(strings.vi.appName);
  });

  it('turns OS backup off and configures expo-localization for en and vi', () => {
    expect(expo.android.allowBackup).toBe(false);
    const localization = (expo.plugins ?? []).find(
      (entry): entry is [string, Record<string, unknown>] =>
        Array.isArray(entry) && entry[0] === 'expo-localization',
    );
    expect(localization).toBeDefined();
    expect(localization?.[1]).toEqual({ supportedLocales: { android: ['en', 'vi'] } });
  });
});
