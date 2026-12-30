import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = process.env.VERIFY_APK_SCRIPT ?? join(__dirname, 'verify-apk.sh');
const TIMEOUT_MS = 90_000;
const ANDROID = 'http://schemas.android.com/apk/res/android';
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
const RULES_ID = '0x7f150000';
const BACKUP_ID = '0x7f150001';
const LOCALES_ID = '0x7f150002';

type Variant = 'debug' | 'release';
type XmlNode = { tag: string; attrs?: [string, string][]; children?: XmlNode[] };
type Resource = { name: string; id: string; values: string[] };
type Fixture = {
  badging: string[];
  applicationAttributes: string[];
  activityAttributes: string[];
  resources: Resource[];
  files: Record<string, string>;
  zipEntries: string[];
  failing: string[];
  secondApplicationAttributes?: string[];
};
type Run = { status: number | null; stdout: string; stderr: string };

function exclude(domain: string, path = '.'): XmlNode {
  return { tag: 'exclude', attrs: [['domain', domain], ['path', path]] };
}

function excludeAll(): XmlNode[] {
  return DOMAINS.map((domain) => exclude(domain));
}

function section(tag: string, children: XmlNode[] = excludeAll()): XmlNode {
  return { tag, children };
}

function dataExtraction(
  children: XmlNode[] = [section('cloud-backup'), section('device-transfer')],
): XmlNode {
  return { tag: 'data-extraction-rules', children };
}

function fullBackup(children: XmlNode[] = excludeAll()): XmlNode {
  return { tag: 'full-backup-content', children };
}

function xmlTree(root: XmlNode, namespaced = false): string {
  const base = namespaced ? 2 : 0;
  const lines: string[] = namespaced ? [`N: android=${ANDROID} (line=1)`] : [];
  const walk = (node: XmlNode, depth: number): void => {
    const pad = ' '.repeat(base + depth * 4);
    lines.push(`${pad}E: ${node.tag} (line=${lines.length + 1})`);
    for (const [name, value] of node.attrs ?? []) {
      lines.push(`${pad}  A: ${name}="${value}" (Raw: "${value}")`);
    }
    for (const child of node.children ?? []) walk(child, depth + 1);
  };
  walk(root, 0);
  return lines.join('\n');
}

function rulePaths(variant: Variant): { rules: string; backup: string } {
  return variant === 'release'
    ? { rules: 'res/4j.xml', backup: 'res/br.xml' }
    : { rules: 'res/xml/data_extraction_rules.xml', backup: 'res/xml/full_backup_content.xml' };
}

function goodFixture(variant: Variant): Fixture {
  const paths = rulePaths(variant);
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
    applicationAttributes: [
      `A: ${ANDROID}:label(0x01010001)=@0x7f13001c`,
      `A: ${ANDROID}:allowBackup(0x01010280)=false`,
      `A: ${ANDROID}:fullBackupContent(0x010104eb)=@${BACKUP_ID}`,
      `A: ${ANDROID}:dataExtractionRules(0x0101063e)=@${RULES_ID}`,
    ],
    activityAttributes: [`A: ${ANDROID}:name(0x01010003)=".MainActivity" (Raw: ".MainActivity")`],
    resources: [
      { name: 'xml/data_extraction_rules', id: RULES_ID, values: [`() (file) ${paths.rules} type=XML`] },
      { name: 'xml/full_backup_content', id: BACKUP_ID, values: [`() (file) ${paths.backup} type=XML`] },
      { name: 'xml/locales_config', id: LOCALES_ID, values: ['() (file) res/Zb.xml type=XML'] },
    ],
    files: {
      [paths.rules]: xmlTree(dataExtraction()),
      [paths.backup]: xmlTree(fullBackup()),
    },
    zipEntries: variant === 'release' ? ['classes.dex', 'assets/index.android.bundle'] : ['classes.dex'],
    failing: [],
  };
}

function withValues(fixture: Fixture, name: string, values: string[], files: Record<string, string> = {}): Fixture {
  return {
    ...fixture,
    resources: fixture.resources.map((resource) =>
      resource.name === name ? { ...resource, values } : resource,
    ),
    files: { ...fixture.files, ...files },
  };
}

function manifestTree(fixture: Fixture): string {
  return [
    `N: android=${ANDROID} (line=1)`,
    '  E: manifest (line=1)',
    `    A: ${ANDROID}:versionCode(0x0101021b)=1`,
    '    A: package="com.kobiqx.tallybook" (Raw: "com.kobiqx.tallybook")',
    '      E: application (line=20)',
    ...fixture.applicationAttributes.map((attribute) => `        ${attribute}`),
    '          E: activity (line=30)',
    ...fixture.activityAttributes.map((attribute) => `            ${attribute}`),
    ...(fixture.secondApplicationAttributes
      ? [
          '      E: application (line=40)',
          ...fixture.secondApplicationAttributes.map((attribute) => `        ${attribute}`),
        ]
      : []),
  ].join('\n');
}

function resourcesDump(resources: Resource[]): string {
  return [
    'Binary APK',
    'Package name=com.kobiqx.tallybook id=7f',
    `  type xml id=15 entryCount=${resources.length}`,
    ...resources.flatMap((resource) => [
      `    resource ${resource.id} ${resource.name}`,
      ...resource.values.map((value) => `      ${value}`),
    ]),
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
if [ -e "$dir/fail/$(printf '%s' "$file" | tr '/' '_')" ]; then
  echo "fake aapt2: failing on $file" >&2
  exit 1
fi
if [ ! -f "$dir/$file" ]; then
  echo "fake aapt2: no such entry for $apk: $file" >&2
  exit 1
fi
cat "$dir/$file"
`;

let workDirectory = '';

beforeEach(() => {
  workDirectory = mkdtempSync(join(tmpdir(), 'verify-apk-hardening-'));
  writeFileSync(join(workDirectory, 'aapt2'), FAKE_AAPT2);
  chmodSync(join(workDirectory, 'aapt2'), 0o755);
});

afterEach(() => {
  rmSync(workDirectory, { recursive: true, force: true });
});

function writeApk(name: string, fixture: Fixture): string {
  const fixtureDirectory = join(workDirectory, 'fake', name);
  const contentDirectory = join(workDirectory, 'content', name);
  const apk = join(workDirectory, `${name}.apk`);
  for (const stale of [fixtureDirectory, contentDirectory, apk]) rmSync(stale, { recursive: true, force: true });
  mkdirSync(join(fixtureDirectory, 'xmltree'), { recursive: true });
  mkdirSync(join(fixtureDirectory, 'fail'), { recursive: true });
  writeFileSync(join(fixtureDirectory, 'badging.txt'), `${fixture.badging.join('\n')}\n`);
  writeFileSync(join(fixtureDirectory, 'resources.txt'), `${resourcesDump(fixture.resources)}\n`);
  writeFileSync(join(fixtureDirectory, 'xmltree', 'AndroidManifest.xml'), `${manifestTree(fixture)}\n`);
  for (const [path, tree] of Object.entries(fixture.files)) {
    writeFileSync(join(fixtureDirectory, 'xmltree', path.split('/').join('_')), `${tree}\n`);
  }
  for (const failing of fixture.failing) {
    writeFileSync(join(fixtureDirectory, 'fail', failing.split('/').join('_')), '');
  }

  for (const entry of fixture.zipEntries) {
    const target = join(contentDirectory, entry);
    mkdirSync(join(target, '..'), { recursive: true });
    writeFileSync(target, 'x');
  }
  const zip = spawnSync('zip', ['-q', '-r', apk, ...fixture.zipEntries], { cwd: contentDirectory });
  expect(zip.status).toBe(0);
  return apk;
}

function verify(debug: Fixture, release: Fixture): Run {
  const result = spawnSync(SCRIPT, [writeApk('debug', debug), writeApk('release', release)], {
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

function expectRejected(run: Run, variant: Variant, field: string): void {
  expect(run.stderr).toContain(`mismatch ${variant}:${field}`);
  expect(run.stdout).not.toContain(`verified com.kobiqx.tallybook (${variant})`);
  expect(run.status).toBe(1);
}

function expectBothVerified(run: Run): void {
  expect(run.stderr).toBe('');
  expect(run.stdout).toContain('verified com.kobiqx.tallybook (debug)');
  expect(run.stdout).toContain('verified com.kobiqx.tallybook (release)');
  expect(run.status).toBe(0);
}

describe('verify-apk.sh hardening', () => {
  it(
    'fails unless each rule resource is one file in the default configuration',
    () => {
      const good = goodFixture('release');
      const defaultRules = '() (file) res/4j.xml type=XML';
      const v31Rules = '(v31) (file) res/xml-v31/data_extraction_rules.xml type=XML';
      const v31Path = 'res/xml-v31/data_extraction_rules.xml';

      const badV31 = withValues(good, 'xml/data_extraction_rules', [defaultRules, v31Rules], {
        [v31Path]: xmlTree(
          dataExtraction([section('cloud-backup', [{ tag: 'include', attrs: [['domain', 'root'], ['path', '.']] }])]),
        ),
      });
      const badV31Run = verify(goodFixture('debug'), badV31);
      expectRejected(badV31Run, 'release', 'data_extraction_rules-variants');
      expect(badV31Run.stderr).toContain(v31Rules);

      const goodV31 = withValues(good, 'xml/data_extraction_rules', [defaultRules, v31Rules], {
        [v31Path]: xmlTree(dataExtraction()),
      });
      expectRejected(verify(goodFixture('debug'), goodV31), 'release', 'data_extraction_rules-variants');

      const v31Reference = withValues(good, 'xml/data_extraction_rules', [defaultRules, '(v31) @xml/other']);
      const v31ReferenceRun = verify(goodFixture('debug'), v31Reference);
      expectRejected(v31ReferenceRun, 'release', 'data_extraction_rules-variants');
      expect(v31ReferenceRun.stderr).toContain('(v31) @xml/other');

      const v31Null = withValues(good, 'xml/full_backup_content', ['() (file) res/br.xml type=XML', '(v31) @null']);
      const v31NullRun = verify(goodFixture('debug'), v31Null);
      expectRejected(v31NullRun, 'release', 'full_backup_content-variants');
      expect(v31NullRun.stderr).toContain('(v31) @null');

      const landPath = 'res/xml-land/data_extraction_rules.xml';
      const landRules = `(land) (file) ${landPath} type=XML`;
      const defaultReference = withValues(good, 'xml/data_extraction_rules', ['() @xml/other', landRules], {
        [landPath]: xmlTree(dataExtraction()),
      });
      expectRejected(verify(goodFixture('debug'), defaultReference), 'release', 'data_extraction_rules-variants');

      const onlyLand = withValues(good, 'xml/data_extraction_rules', [landRules], {
        [landPath]: xmlTree(dataExtraction()),
      });
      expectRejected(verify(goodFixture('debug'), onlyLand), 'release', 'data_extraction_rules-variants');

      const debugBackupPath = 'res/xml-v31/full_backup_content.xml';
      const debugV31 = withValues(
        goodFixture('debug'),
        'xml/full_backup_content',
        ['() (file) res/xml/full_backup_content.xml type=XML', `(v31) (file) ${debugBackupPath} type=XML`],
        { [debugBackupPath]: xmlTree(fullBackup()) },
      );
      const debugRun = verify(debugV31, goodFixture('release'));
      expectRejected(debugRun, 'debug', 'full_backup_content-variants');
      expect(debugRun.stdout).toContain('verified com.kobiqx.tallybook (release)');
    },
    TIMEOUT_MS,
  );

  it(
    'fails when the APK in the debug slot is not debuggable',
    () => {
      const notDebuggable = goodFixture('debug');
      notDebuggable.badging = notDebuggable.badging.filter((line) => line !== 'application-debuggable');
      const notDebuggableRun = verify(notDebuggable, goodFixture('release'));
      expectRejected(notDebuggableRun, 'debug', 'debuggable');
      expect(notDebuggableRun.stdout).toContain('verified com.kobiqx.tallybook (release)');

      expectRejected(verify(goodFixture('release'), goodFixture('release')), 'debug', 'debuggable');
    },
    TIMEOUT_MS,
  );

  it(
    'fails when the manifest declares a backup agent',
    () => {
      const agent = `A: ${ANDROID}:backupAgent(0x0101027f)=".Agent" (Raw: ".Agent")`;
      for (const variant of ['debug', 'release'] as const) {
        const withAgent = goodFixture(variant);
        withAgent.applicationAttributes = [agent, ...withAgent.applicationAttributes];
        const run =
          variant === 'debug'
            ? verify(withAgent, goodFixture('release'))
            : verify(goodFixture('debug'), withAgent);
        expectRejected(run, variant, 'backupAgent');
      }
    },
    TIMEOUT_MS,
  );

  it(
    'fails when the rules differ from the expected list in order or nesting, or allowBackup false is not on application',
    () => {
      const paths = rulePaths('release');
      const withRules = (rules: XmlNode): Fixture => ({
        ...goodFixture('release'),
        files: { ...goodFixture('release').files, [paths.rules]: xmlTree(rules) },
      });
      const withBackup = (backup: XmlNode): Fixture => ({
        ...goodFixture('release'),
        files: { ...goodFixture('release').files, [paths.backup]: xmlTree(backup) },
      });
      const swapped = (): XmlNode[] => {
        const excludes = excludeAll();
        return [excludes[1], excludes[0], ...excludes.slice(2)];
      };
      const doubled = (): XmlNode[] => [...excludeAll(), exclude('database')];

      const rulesCases: XmlNode[] = [
        dataExtraction([section('cloud-backup', []), section('device-transfer', []), ...excludeAll()]),
        dataExtraction([section('cloud-backup', [...excludeAll(), section('device-transfer')])]),
        dataExtraction([section('device-transfer'), section('cloud-backup')]),
        dataExtraction([section('cloud-backup', swapped()), section('device-transfer')]),
        dataExtraction([section('cloud-backup'), section('device-transfer', doubled())]),
        dataExtraction([
          section('cloud-backup', [
            { tag: 'exclude', attrs: [['domain', 'root'], ['path', '.'], ['requireFlags', 'clientSideEncryption']] },
            ...excludeAll().slice(1),
          ]),
          section('device-transfer'),
        ]),
        dataExtraction([section('cloud-backup', [exclude('root', '."/x'), ...excludeAll().slice(1)]), section('device-transfer')]),
      ];
      for (const rules of rulesCases) {
        expectRejected(verify(goodFixture('debug'), withRules(rules)), 'release', 'data_extraction_rules:layout');
      }

      const nested = excludeAll().filter((node) => node.attrs?.[0][1] !== 'database');
      nested[1] = { ...exclude('file'), children: [exclude('database')] };
      const backupCases: XmlNode[] = [fullBackup(swapped()), fullBackup(nested), fullBackup(doubled())];
      for (const backup of backupCases) {
        expectRejected(verify(goodFixture('debug'), withBackup(backup)), 'release', 'full_backup_content:layout');
      }

      const allowedOnApplication = goodFixture('release');
      allowedOnApplication.applicationAttributes = allowedOnApplication.applicationAttributes.map((attribute) =>
        attribute.replace('allowBackup(0x01010280)=false', 'allowBackup(0x01010280)=true'),
      );
      allowedOnApplication.activityAttributes = [
        ...allowedOnApplication.activityAttributes,
        `A: ${ANDROID}:allowBackup(0x01010280)=false`,
      ];
      expectRejected(verify(goodFixture('debug'), allowedOnApplication), 'release', 'allowBackup');

      const allowedOnFirstApplication = {
        ...allowedOnApplication,
        activityAttributes: goodFixture('release').activityAttributes,
        secondApplicationAttributes: [`A: ${ANDROID}:allowBackup(0x01010280)=false`],
      };
      expectRejected(verify(goodFixture('debug'), allowedOnFirstApplication), 'release', 'application');

      for (const attributeName of ['dataExtractionRules', 'fullBackupContent']) {
        const rulesOnActivity = goodFixture('release');
        const rulesAttribute = rulesOnActivity.applicationAttributes.find((attribute) =>
          attribute.includes(attributeName),
        ) as string;
        rulesOnActivity.applicationAttributes = rulesOnActivity.applicationAttributes.filter(
          (attribute) => attribute !== rulesAttribute,
        );
        rulesOnActivity.activityAttributes = [...rulesOnActivity.activityAttributes, rulesAttribute];
        expectRejected(verify(goodFixture('debug'), rulesOnActivity), 'release', attributeName);
      }

      const namespaced = {
        ...goodFixture('release'),
        files: { ...goodFixture('release').files, [paths.rules]: xmlTree(dataExtraction(), true) },
      };
      expect(namespaced.files[paths.rules].split('\n').slice(0, 4)).toEqual([
        `N: android=${ANDROID} (line=1)`,
        '  E: data-extraction-rules (line=2)',
        '      E: cloud-backup (line=3)',
        '          E: exclude (line=4)',
      ]);
      expectBothVerified(verify(goodFixture('debug'), namespaced));
    },
    TIMEOUT_MS,
  );

  it(
    'fails on each rule fault the earlier tests left out',
    () => {
      const paths = rulePaths('release');
      const failing = (dump: string): Fixture => ({ ...goodFixture('release'), failing: [dump] });
      expectRejected(verify(goodFixture('debug'), failing('badging.txt')), 'release', 'badging');
      expectRejected(verify(goodFixture('debug'), failing('xmltree/AndroidManifest.xml')), 'release', 'manifest');
      expectRejected(verify(goodFixture('debug'), failing('resources.txt')), 'release', 'resources');

      const rulesUnreadable = verify(goodFixture('debug'), failing(`xmltree/${paths.rules}`));
      expectRejected(rulesUnreadable, 'release', `data_extraction_rules: cannot read ${paths.rules}`);
      const backupUnreadable = verify(goodFixture('debug'), failing(`xmltree/${paths.backup}`));
      expectRejected(backupUnreadable, 'release', `full_backup_content: cannot read ${paths.backup}`);

      const withFile = (path: string, tree: XmlNode): Fixture => ({
        ...goodFixture('release'),
        files: { ...goodFixture('release').files, [path]: xmlTree(tree) },
      });
      expectRejected(
        verify(goodFixture('debug'), withFile(paths.rules, { ...dataExtraction(), tag: 'wrong-root' })),
        'release',
        'data_extraction_rules:root',
      );
      expectRejected(
        verify(
          goodFixture('debug'),
          withFile(
            paths.rules,
            dataExtraction([section('cloud-backup'), section('device-transfer'), section('cross-platform-transfer')]),
          ),
        ),
        'release',
        'data_extraction_rules:unexpected-cross-platform-transfer',
      );
      expectRejected(
        verify(
          goodFixture('debug'),
          withFile(paths.backup, fullBackup([...excludeAll(), { tag: 'include', attrs: [['domain', 'file'], ['path', '.']] }])),
        ),
        'release',
        'full_backup_content:include',
      );
      expectRejected(
        verify(
          goodFixture('debug'),
          withFile(
            paths.rules,
            dataExtraction([
              section('cloud-backup', [exclude('root', 'db'), ...excludeAll().slice(1)]),
              section('device-transfer'),
            ]),
          ),
        ),
        'release',
        'data_extraction_rules:cloud-backup:root',
      );

      const otherResource = goodFixture('release');
      otherResource.applicationAttributes = otherResource.applicationAttributes.map((attribute) =>
        attribute.replace(`dataExtractionRules(0x0101063e)=@${RULES_ID}`, `dataExtractionRules(0x0101063e)=@${LOCALES_ID}`),
      );
      expectRejected(verify(goodFixture('debug'), otherResource), 'release', 'dataExtractionRules-resource');

      const wrongLabel = goodFixture('release');
      wrongLabel.badging = wrongLabel.badging.map((line) =>
        line === "application-label:'Tallybook'" ? "application-label:'Wrong'" : line,
      );
      expectRejected(verify(goodFixture('debug'), wrongLabel), 'release', 'application-label');

      const wrongDebugPackage = goodFixture('debug');
      wrongDebugPackage.badging[0] = "package: name='com.example.wrong' versionCode='1' versionName='0.1.0'";
      const debugOnly = verify(wrongDebugPackage, goodFixture('release'));
      expectRejected(debugOnly, 'debug', 'package');
      expect(debugOnly.stdout).toContain('verified com.kobiqx.tallybook (release)');
    },
    TIMEOUT_MS,
  );

  it(
    'passes the good fixture of this file',
    () => {
      expectBothVerified(verify(goodFixture('debug'), goodFixture('release')));
    },
    TIMEOUT_MS,
  );
});
