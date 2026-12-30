import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  withAndroidManifest,
  withDangerousMod,
  type AndroidConfig,
  type ConfigPlugin,
} from 'expo/config-plugins';

// Excludes all app data from Android cloud backup and device-to-device transfer.
// The owner settled device-only storage with no backup (docs/context.md).
//
// - android:allowBackup="false" turns backup off, but on Android 12+ some
//   manufacturers still allow device-to-device transfer with it.
// - android:dataExtractionRules (Android 12+) excludes every domain from both
//   modes; a missing <device-transfer> section would leave that mode enabled.
// - android:fullBackupContent (Android 11 and older) excludes every domain too.
//
// No <cross-platform-transfer> section: that mode stays off while allowBackup
// is false and the app declares no iOS identity. Add one when iOS delivery starts.

export const DATA_EXTRACTION_RULES = 'data_extraction_rules';
export const FULL_BACKUP_CONTENT = 'full_backup_content';

const DOMAINS = [
  'root',
  'file',
  'database',
  'sharedpref',
  'external',
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
] as const;

function excludeEveryDomain(indent: string): string {
  return DOMAINS.map((domain) => `${indent}<exclude domain="${domain}" path="." />`).join('\n');
}

export function dataExtractionRulesXml(): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<data-extraction-rules>',
    '  <cloud-backup>',
    excludeEveryDomain('    '),
    '  </cloud-backup>',
    '  <device-transfer>',
    excludeEveryDomain('    '),
    '  </device-transfer>',
    '</data-extraction-rules>',
    '',
  ].join('\n');
}

export function fullBackupContentXml(): string {
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<full-backup-content>',
    excludeEveryDomain('  '),
    '</full-backup-content>',
    '',
  ].join('\n');
}

export function setBackupAttributes(
  manifest: AndroidConfig.Manifest.AndroidManifest,
): AndroidConfig.Manifest.AndroidManifest {
  const application = manifest.manifest.application?.[0];
  if (!application) {
    throw new Error('withNoBackupOrTransfer: AndroidManifest.xml has no <application> element');
  }
  application.$ = {
    ...application.$,
    'android:allowBackup': 'false',
    'android:dataExtractionRules': `@xml/${DATA_EXTRACTION_RULES}`,
    'android:fullBackupContent': `@xml/${FULL_BACKUP_CONTENT}`,
  } as typeof application.$;
  return manifest;
}

const withNoBackupOrTransfer: ConfigPlugin = (config) => {
  config = withAndroidManifest(config, (manifestConfig) => {
    manifestConfig.modResults = setBackupAttributes(manifestConfig.modResults);
    return manifestConfig;
  });

  // No mod plugin writes res/xml files, so a dangerous mod writes both files.
  // It overwrites them with fixed content, so repeated prebuilds stay identical.
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const xmlDirectory = join(modConfig.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml');
      await mkdir(xmlDirectory, { recursive: true });
      await writeFile(join(xmlDirectory, `${DATA_EXTRACTION_RULES}.xml`), dataExtractionRulesXml());
      await writeFile(join(xmlDirectory, `${FULL_BACKUP_CONTENT}.xml`), fullBackupContentXml());
      return modConfig;
    },
  ]);
};

export default withNoBackupOrTransfer;
