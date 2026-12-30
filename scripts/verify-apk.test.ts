import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// These tests drive scripts/verify-apk.sh with a fake aapt2 whose output copies the
// format of build-tools 36.0.0 aapt2. The release fixture stores its rule files at
// shortened resource paths, as AGP does for non-debuggable variants.

const SCRIPT = join(__dirname, 'verify-apk.sh');
const TIMEOUT_MS = 30_000;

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
];

type Variant = 'debug' | 'release';
type Rule = { tag: 'exclude' | 'include'; domain: string; path: string };

type Fixture = {
  badging: string[];
  manifestAttributes: string[];
  resources: { name: string; path: string }[];
  rules: Record<string, string>;
  zipEntries: string[];
};

const ANDROID = 'http://schemas.android.com/apk/res/android';
const RULES_ID = '0x7f150000';
const BACKUP_ID = '0x7f150001';

function excludeAll(): Rule[] {
  return DOMAINS.map((domain) => ({ tag: 'exclude', domain, path: '.' }));
}

function ruleLines(rules: Rule[], indent: string): string[] {
  return rules.flatMap((rule, index) => [
    `${indent}E: ${rule.tag} (line=${index + 4})`,
    `${indent}  A: domain="${rule.domain}" (Raw: "${rule.domain}")`,
    `${indent}  A: path="${rule.path}" (Raw: "${rule.path}")`,
  ]);
}

function dataExtractionTree(sections: Record<string, Rule[]>): string {
  const lines = ['E: data-extraction-rules (line=2)'];
  for (const [section, rules] of Object.entries(sections)) {
    lines.push(`    E: ${section} (line=3)`, ...ruleLines(rules, '        '));
  }
  return lines.join('\n');
}

function fullBackupTree(rules: Rule[]): string {
  return ['E: full-backup-content (line=2)', ...ruleLines(rules, '    ')].join('\n');
}

function goodFixture(variant: Variant): Fixture {
  const rulesPath = variant === 'release' ? 'res/4j.xml' : 'res/xml/data_extraction_rules.xml';
  const backupPath = variant === 'release' ? 'res/br.xml' : 'res/xml/full_backup_content.xml';
  return {
    badging: [
      "package: name='com.kobiqx.tallybook' versionCode='1' versionName='0.1.0' platformBuildVersionName='16' platformBuildVersionCode='36' compileSdkVersion='36' compileSdkVersionCodename='16'",
      "minSdkVersion:'24'",
      "targetSdkVersion:'36'",
      "application-label:'Tallybook'",
      "application-label-vi:'Sổ Kỳ'",
      "application: label='Tallybook' icon='res/mipmap-mdpi-v4/ic_launcher.webp'",
      ...(variant === 'debug' ? ['application-debuggable'] : []),
      "launchable-activity: name='com.kobiqx.tallybook.MainActivity'  label='' icon=''",
    ],
    manifestAttributes: [
      `A: ${ANDROID}:label(0x01010001)=@0x7f13001c`,
      `A: ${ANDROID}:allowBackup(0x01010280)=false`,
      `A: ${ANDROID}:fullBackupContent(0x010104eb)=@${BACKUP_ID}`,
      `A: ${ANDROID}:dataExtractionRules(0x0101063e)=@${RULES_ID}`,
    ],
    resources: [
      { name: 'xml/data_extraction_rules', path: rulesPath },
      { name: 'xml/full_backup_content', path: backupPath },
    ],
    rules: {
      [rulesPath]: dataExtractionTree({ 'cloud-backup': excludeAll(), 'device-transfer': excludeAll() }),
      [backupPath]: fullBackupTree(excludeAll()),
    },
    zipEntries: variant === 'release' ? ['classes.dex', 'assets/index.android.bundle'] : ['classes.dex'],
  };
}

function manifestTree(attributes: string[]): string {
  return [
    `N: android=${ANDROID} (line=1)`,
    '  E: manifest (line=1)',
    `    A: ${ANDROID}:versionCode(0x0101021b)=1`,
    '    A: package="com.kobiqx.tallybook" (Raw: "com.kobiqx.tallybook")',
    '      E: application (line=20)',
    ...attributes.map((attribute) => `        ${attribute}`),
  ].join('\n');
}

function resourcesDump(resources: { name: string; path: string }[]): string {
  const ids: Record<string, string> = {
    'xml/data_extraction_rules': RULES_ID,
    'xml/full_backup_content': BACKUP_ID,
  };
  return [
    'Binary APK',
    'Package name=com.kobiqx.tallybook id=7f',
    `  type xml id=15 entryCount=${resources.length + 1}`,
    ...resources.flatMap((resource) => [
      `    resource ${ids[resource.name] ?? '0x7f15000f'} ${resource.name}`,
      `      () (file) ${resource.path} type=XML`,
    ]),
    '    resource 0x7f150002 xml/locales_config',
    '      () (file) res/Zb.xml type=XML',
  ].join('\n');
}

const FAKE_AAPT2 = `#!/bin/bash
set -eu
command="$1 $2"
shift 2
case "$command" in
  "dump badging") apk="$1"; file=badging.txt ;;
  "dump resources") apk="$1"; file=resources.txt ;;
  "dump xmltree")
    [ "$1" = "--file" ] || { echo "fake aapt2: expected --file" >&2; exit 9; }
    apk="$3"
    file="xmltree/$(printf '%s' "$2" | tr '/' '_')"
    ;;
  *) echo "fake aapt2: unknown command $command" >&2; exit 9 ;;
esac
dir="$FAKE_AAPT2_DIR/$(basename "$apk" .apk)"
if [ ! -f "$dir/$file" ]; then
  echo "fake aapt2: no such entry for $apk: $file" >&2
  exit 1
fi
cat "$dir/$file"
`;

type Run = { status: number | null; stdout: string; stderr: string };

let workDirectory = '';

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), 'verify-apk-'));
  writeFileSync(join(workDirectory, 'aapt2'), FAKE_AAPT2);
  chmodSync(join(workDirectory, 'aapt2'), 0o755);
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true });
});

function writeApk(variant: Variant, fixture: Fixture, badgingFiller = ''): string {
  const fixtureDirectory = join(workDirectory, 'fake', variant);
  mkdirSync(join(fixtureDirectory, 'xmltree'), { recursive: true });
  writeFileSync(join(fixtureDirectory, 'badging.txt'), `${fixture.badging.join('\n')}\n${badgingFiller}`);
  writeFileSync(join(fixtureDirectory, 'resources.txt'), `${resourcesDump(fixture.resources)}\n`);
  writeFileSync(
    join(fixtureDirectory, 'xmltree', 'AndroidManifest.xml'),
    `${manifestTree(fixture.manifestAttributes)}\n`,
  );
  for (const [path, tree] of Object.entries(fixture.rules)) {
    writeFileSync(join(fixtureDirectory, 'xmltree', path.split('/').join('_')), `${tree}\n`);
  }

  const contentDirectory = join(workDirectory, 'content', variant);
  for (const entry of fixture.zipEntries) {
    const target = join(contentDirectory, entry);
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, 'x');
  }
  const apk = join(workDirectory, `${variant}.apk`);
  const zip = spawnSync('zip', ['-q', '-r', apk, ...fixture.zipEntries], { cwd: contentDirectory });
  expect(zip.status).toBe(0);
  return apk;
}

function runScript(args: string[]): Run {
  const result = spawnSync(SCRIPT, args, {
    encoding: 'utf8',
    env: {
      ...process.env,
      AAPT2: join(workDirectory, 'aapt2'),
      FAKE_AAPT2_DIR: join(workDirectory, 'fake'),
    },
    maxBuffer: 16 * 1024 * 1024,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function verify(debug: Fixture, release: Fixture, badgingFiller = ''): Run {
  return runScript([writeApk('debug', debug, badgingFiller), writeApk('release', release, badgingFiller)]);
}

function expectBothVerified(run: Run): void {
  expect(run.stderr).toBe('');
  expect(run.status).toBe(0);
  expect(run.stdout).toContain('verified com.kobiqx.tallybook (debug)');
  expect(run.stdout).toContain('verified com.kobiqx.tallybook (release)');
}

function expectMismatch(run: Run, field: string): void {
  expect(run.status).toBe(1);
  expect(run.stderr).toContain(`mismatch ${field}`);
}

function replaceRules(fixture: Fixture, name: string, tree: string): Fixture {
  const path = fixture.resources.find((resource) => resource.name === name)?.path ?? '';
  return { ...fixture, rules: { ...fixture.rules, [path]: tree } };
}

describe('verify-apk.sh', () => {
  it(
    'passes on output longer than the pipe buffer when the match comes first',
    () => {
      const filler = Array.from(
        { length: 40_000 },
        (_, index) => `uses-permission: name='android.permission.FILLER_${String(index).padStart(6, '0')}'`,
      ).join('\n');
      expect(Buffer.byteLength(filler)).toBeGreaterThan(1024 * 1024);

      expectBothVerified(verify(goodFixture('debug'), goodFixture('release'), filler));
    },
    TIMEOUT_MS,
  );

  it(
    'passes when the release APK stores its rule files at shortened resource paths',
    () => {
      const debug = goodFixture('debug');
      const release = goodFixture('release');
      expect(debug.resources.map((resource) => resource.path)).toEqual([
        'res/xml/data_extraction_rules.xml',
        'res/xml/full_backup_content.xml',
      ]);
      expect(release.resources.map((resource) => resource.path)).toEqual(['res/4j.xml', 'res/br.xml']);

      expectBothVerified(verify(debug, release));
    },
    TIMEOUT_MS,
  );

  it('reads aapt2 output through here-strings, not pipes into grep', () => {
    const script = readFileSync(SCRIPT, 'utf8');
    expect(script).toContain('<<<');
    expect(script).not.toMatch(/\|\s*grep\b/);
  });

  it(
    'names the APK and the field on each mismatch',
    () => {
      const wrongPackage = goodFixture('release');
      wrongPackage.badging[0] = "package: name='com.example.wrong' versionCode='1' versionName='0.1.0'";
      const packageRun = verify(goodFixture('debug'), wrongPackage);
      expectMismatch(packageRun, 'release:package');
      expect(packageRun.stdout).toContain('verified com.kobiqx.tallybook (debug)');
      expect(packageRun.stdout).not.toContain('(release)');

      const wrongMinSdk = goodFixture('release');
      wrongMinSdk.badging[1] = "minSdkVersion:'23'";
      expectMismatch(verify(goodFixture('debug'), wrongMinSdk), 'release:minSdkVersion');

      const wrongLabel = goodFixture('release');
      wrongLabel.badging[4] = "application-label-vi:'Wrong'";
      expectMismatch(verify(goodFixture('debug'), wrongLabel), 'release:application-label-vi');
    },
    TIMEOUT_MS,
  );

  it(
    'fails when a backup attribute, section or domain is missing',
    () => {
      const noRulesAttribute = goodFixture('release');
      noRulesAttribute.manifestAttributes = noRulesAttribute.manifestAttributes.filter(
        (attribute) => !attribute.includes('dataExtractionRules'),
      );
      expectMismatch(verify(goodFixture('debug'), noRulesAttribute), 'release:dataExtractionRules');

      const noBackupAttribute = goodFixture('debug');
      noBackupAttribute.manifestAttributes = noBackupAttribute.manifestAttributes.filter(
        (attribute) => !attribute.includes('fullBackupContent'),
      );
      expectMismatch(verify(noBackupAttribute, goodFixture('release')), 'debug:fullBackupContent');

      const backupAllowed = goodFixture('debug');
      backupAllowed.manifestAttributes = backupAllowed.manifestAttributes.map((attribute) =>
        attribute.replace('allowBackup(0x01010280)=false', 'allowBackup(0x01010280)=true'),
      );
      expectMismatch(verify(backupAllowed, goodFixture('release')), 'debug:allowBackup');

      const noDeviceTransfer = replaceRules(
        goodFixture('release'),
        'xml/data_extraction_rules',
        dataExtractionTree({ 'cloud-backup': excludeAll() }),
      );
      expectMismatch(
        verify(goodFixture('debug'), noDeviceTransfer),
        'release:data_extraction_rules:device-transfer',
      );

      const noDeviceFile = replaceRules(
        goodFixture('release'),
        'xml/data_extraction_rules',
        dataExtractionTree({
          'cloud-backup': excludeAll(),
          'device-transfer': excludeAll().filter((rule) => rule.domain !== 'device_file'),
        }),
      );
      expectMismatch(
        verify(goodFixture('debug'), noDeviceFile),
        'release:data_extraction_rules:device-transfer:device_file',
      );

      const withInclude = replaceRules(
        goodFixture('debug'),
        'xml/data_extraction_rules',
        dataExtractionTree({
          'cloud-backup': [...excludeAll(), { tag: 'include', domain: 'file', path: '.' }],
          'device-transfer': excludeAll(),
        }),
      );
      expectMismatch(verify(withInclude, goodFixture('release')), 'debug:data_extraction_rules:include');

      const oldAndroidGap = replaceRules(
        goodFixture('release'),
        'xml/full_backup_content',
        fullBackupTree(excludeAll().filter((rule) => rule.domain !== 'device_sharedpref')),
      );
      expectMismatch(
        verify(goodFixture('debug'), oldAndroidGap),
        'release:full_backup_content:full-backup-content:device_sharedpref',
      );

      const unresolved = goodFixture('release');
      unresolved.resources = unresolved.resources.filter(
        (resource) => resource.name !== 'xml/data_extraction_rules',
      );
      expectMismatch(
        verify(goodFixture('debug'), unresolved),
        'release:dataExtractionRules-resource',
      );
    },
    TIMEOUT_MS,
  );

  it(
    'fails when the release APK has no embedded bundle or is debuggable',
    () => {
      const noBundle = goodFixture('release');
      noBundle.zipEntries = ['classes.dex'];
      expectMismatch(verify(goodFixture('debug'), noBundle), 'release:bundle');

      const debuggable = goodFixture('release');
      debuggable.badging.push('application-debuggable');
      expectMismatch(verify(goodFixture('debug'), debuggable), 'release:debuggable');
    },
    TIMEOUT_MS,
  );

  it(
    'exits 2 unless two existing APK paths are given',
    () => {
      const debugApk = writeApk('debug', goodFixture('debug'));
      for (const args of [[], [debugApk], [debugApk, join(workDirectory, 'missing.apk')]]) {
        const run = runScript(args);
        expect(run.status).toBe(2);
        expect(run.stderr).toContain('usage: verify-apk.sh <debug apk> <release apk>');
      }
    },
    TIMEOUT_MS,
  );
});
