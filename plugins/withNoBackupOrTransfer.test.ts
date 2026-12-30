import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { XML, type AndroidConfig } from 'expo/config-plugins';

import {
  DATA_EXTRACTION_RULES,
  FULL_BACKUP_CONTENT,
  dataExtractionRulesXml,
  fullBackupContentXml,
  setBackupAttributes,
} from './withNoBackupOrTransfer';

const ALL_DOMAINS = [
  'root',
  'file',
  'database',
  'sharedpref',
  'external',
  'device_root',
  'device_file',
  'device_database',
  'device_sharedpref',
];

type Node = Record<string, unknown>;

function asNodes(value: unknown): Node[] {
  return Array.isArray(value) ? (value as Node[]) : [];
}

function childTags(node: Node): string[] {
  return Object.keys(node)
    .filter((key) => key !== '$' && key !== '_')
    .sort();
}

async function parseRoot(xml: string): Promise<{ tag: string; node: Node }> {
  const document = (await XML.parseXMLAsync(xml)) as Node;
  const tags = Object.keys(document);
  expect(tags).toHaveLength(1);
  const tag = tags[0] ?? '';
  const node = document[tag];
  return { tag, node: typeof node === 'object' && node !== null ? (node as Node) : {} };
}

// Each rule container must hold only <exclude> elements, one per domain, each with path ".".
function expectEveryDomainExcluded(container: Node): void {
  expect(childTags(container)).toEqual(['exclude']);
  const rules = asNodes(container.exclude).map((exclude) => {
    const attributes = (exclude.$ ?? {}) as Record<string, string>;
    return `${attributes.domain}|${attributes.path}`;
  });
  expect(rules.sort()).toEqual(ALL_DOMAINS.map((domain) => `${domain}|.`).sort());
}

describe('withNoBackupOrTransfer', () => {
  it('excludes every domain from cloud backup and device transfer', async () => {
    const { tag, node } = await parseRoot(dataExtractionRulesXml());
    expect(tag).toBe('data-extraction-rules');
    expect(childTags(node)).toEqual(['cloud-backup', 'device-transfer']);
    for (const section of ['cloud-backup', 'device-transfer']) {
      const containers = asNodes(node[section]);
      expect(containers).toHaveLength(1);
      expectEveryDomainExcluded(containers[0] ?? {});
    }
  });

  it('excludes every domain from full backup on Android 11 and older', async () => {
    const { tag, node } = await parseRoot(fullBackupContentXml());
    expect(tag).toBe('full-backup-content');
    expectEveryDomainExcluded(node);
  });

  it('sets allowBackup false and points both manifest attributes at the rule files', () => {
    const manifest = {
      manifest: {
        $: { 'xmlns:android': 'http://schemas.android.com/apk/res/android' },
        application: [{ $: { 'android:name': '.MainApplication', 'android:allowBackup': 'true' } }],
      },
    } as unknown as AndroidConfig.Manifest.AndroidManifest;

    const attributes = setBackupAttributes(manifest).manifest.application?.[0]?.$;

    expect(DATA_EXTRACTION_RULES).toBe('data_extraction_rules');
    expect(FULL_BACKUP_CONTENT).toBe('full_backup_content');
    expect(attributes).toEqual({
      'android:name': '.MainApplication',
      'android:allowBackup': 'false',
      'android:dataExtractionRules': '@xml/data_extraction_rules',
      'android:fullBackupContent': '@xml/full_backup_content',
    });
  });

  it('refuses a manifest without an application element', () => {
    const manifest = { manifest: { $: {} } } as unknown as AndroidConfig.Manifest.AndroidManifest;
    expect(() => setBackupAttributes(manifest)).toThrow('no <application> element');
  });

  it('is applied by app.json with allowBackup false', () => {
    const appJson = JSON.parse(readFileSync(join(__dirname, '..', 'app.json'), 'utf8')) as {
      expo: { android: { allowBackup?: boolean }; plugins?: unknown[] };
    };
    expect(appJson.expo.android.allowBackup).toBe(false);
    expect(appJson.expo.plugins).toContain('./plugins/withNoBackupOrTransfer');
  });
});
