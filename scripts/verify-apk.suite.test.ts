import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The release-bundle check of scripts/verify-apk.sh: the embedded bundle must
// be readable, non-empty and free of the storage suite marker. The fake aapt2
// answers as for good APKs (the format of build-tools 36.0.0 aapt2, as in
// verify-apk.test.ts), so only the bundle decides.

const SCRIPT = join(__dirname, 'verify-apk.sh');
const TIMEOUT_MS = 90_000;
const MARKER = 'tallybook-storage-suite';
const ANDROID = 'http://schemas.android.com/apk/res/android';
const DOMAINS = ['root', 'file', 'database', 'sharedpref', 'external', 'device_root', 'device_file', 'device_database', 'device_sharedpref'];

const FAKE_AAPT2 = `#!/bin/bash
set -eu
command="$1 $2"
shift 2
case "$command" in
  "dump badging") apk="$1"; file=badging.txt ;;
  "dump resources") apk="$1"; file=resources.txt ;;
  "dump xmltree") apk="$3"; file="xmltree/$(printf '%s' "$2" | tr '/' '_')" ;;
  *) echo "fake aapt2: unknown command $command" >&2; exit 9 ;;
esac
cat "$FAKE_AAPT2_DIR/$(basename "$apk" .apk)/$file"
`;

function excludeLines(indent: string): string[] {
  return DOMAINS.flatMap((domain, index) => [
    `${indent}E: exclude (line=${index + 4})`,
    `${indent}  A: domain="${domain}" (Raw: "${domain}")`,
    `${indent}  A: path="." (Raw: ".")`,
  ]);
}

let work = '';

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'verify-apk-suite-'));
  writeFileSync(join(work, 'aapt2'), FAKE_AAPT2);
  chmodSync(join(work, 'aapt2'), 0o755);
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

/** Writes a good APK of the variant; `bundle` is the release bundle's bytes, or null for no entry. */
function writeApk(variant: 'debug' | 'release', bundle: Buffer | null): string {
  const fake = join(work, 'fake', variant);
  mkdirSync(join(fake, 'xmltree'), { recursive: true });
  writeFileSync(
    join(fake, 'badging.txt'),
    [
      "package: name='com.kobiqx.tallybook' versionCode='1' versionName='0.1.0'",
      "minSdkVersion:'24'",
      "application-label:'Tallybook'",
      "application-label-vi:'Sổ Kỳ'",
      ...(variant === 'debug' ? ['application-debuggable'] : []),
    ].join('\n') + '\n',
  );
  writeFileSync(
    join(fake, 'resources.txt'),
    [
      'Binary APK',
      '    resource 0x7f150000 xml/data_extraction_rules',
      '      () (file) res/rules.xml type=XML',
      '    resource 0x7f150001 xml/full_backup_content',
      '      () (file) res/backup.xml type=XML',
    ].join('\n') + '\n',
  );
  writeFileSync(
    join(fake, 'xmltree', 'AndroidManifest.xml'),
    [
      '      E: application (line=20)',
      `        A: ${ANDROID}:allowBackup(0x01010280)=false`,
      `        A: ${ANDROID}:fullBackupContent(0x010104eb)=@0x7f150001`,
      `        A: ${ANDROID}:dataExtractionRules(0x0101063e)=@0x7f150000`,
    ].join('\n') + '\n',
  );
  writeFileSync(
    join(fake, 'xmltree', 'res_rules.xml'),
    [
      'E: data-extraction-rules (line=2)',
      '    E: cloud-backup (line=3)',
      ...excludeLines('        '),
      '    E: device-transfer (line=3)',
      ...excludeLines('        '),
    ].join('\n') + '\n',
  );
  writeFileSync(
    join(fake, 'xmltree', 'res_backup.xml'),
    ['E: full-backup-content (line=2)', ...excludeLines('    ')].join('\n') + '\n',
  );

  const content = join(work, 'content', variant);
  rmSync(content, { recursive: true, force: true });
  mkdirSync(join(content, 'assets'), { recursive: true });
  writeFileSync(join(content, 'classes.dex'), 'x');
  const entries = ['classes.dex'];
  if (variant === 'release' && bundle) {
    writeFileSync(join(content, 'assets', 'index.android.bundle'), bundle);
    entries.push('assets/index.android.bundle');
  }
  const apk = join(work, `${variant}.apk`);
  rmSync(apk, { force: true });
  expect(spawnSync('zip', ['-q', apk, ...entries], { cwd: content }).status).toBe(0);
  return apk;
}

function verify(bundle: Buffer | null) {
  const tmp = join(work, 'tmp');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp);
  const debugApk = writeApk('debug', null);
  const releaseApk = writeApk('release', bundle);
  const run = spawnSync(SCRIPT, [debugApk, releaseApk], {
    encoding: 'utf8',
    env: { ...process.env, AAPT2: join(work, 'aapt2'), FAKE_AAPT2_DIR: join(work, 'fake'), TMPDIR: tmp },
    maxBuffer: 16 * 1024 * 1024,
  });
  return { status: run.status, stdout: run.stdout, stderr: run.stderr, leftInTmp: readdirSync(tmp) };
}

/** A bundle above 1 MiB with NUL bytes, and the marker in its first bytes when asked. */
function bigBundle(withMarker: boolean): Buffer {
  const head = Buffer.from(withMarker ? `var s="${MARKER} start";\n` : 'var s="Ledger";\n');
  const body = Buffer.alloc(3 * 1024 * 1024);
  for (let i = 0; i < body.length; i += 1) body[i] = i % 7 === 0 ? 0 : 97 + (i % 26);
  return Buffer.concat([head, body, Buffer.from('\nvar t="No transactions.";\n')]);
}

it(
  'fails when the release bundle holds the storage suite or cannot be read',
  () => {
    expect(bigBundle(true).length).toBeGreaterThan(1024 * 1024);
    expect(bigBundle(true).includes(0)).toBe(true);
    expect(bigBundle(true).subarray(0, 64).toString('latin1')).toContain(MARKER);

    // The marker in the first bytes of a large bundle with NUL bytes.
    const marked = verify(bigBundle(true));
    expect(marked.status).toBe(1);
    expect(marked.stderr).toContain('mismatch release:storage-suite');
    expect(marked.stdout).toContain('verified com.kobiqx.tallybook (debug)');
    expect(marked.stdout).not.toContain('(release)');
    expect(marked.leftInTmp).toEqual([]);

    // The marker at the end of a small bundle.
    const atEnd = verify(Buffer.from(`var a=1;\nconsole.log("${MARKER} pass x");`));
    expect(atEnd.status).toBe(1);
    expect(atEnd.stderr).toContain('mismatch release:storage-suite');

    // No bundle entry: the old mismatch and the new one.
    const missing = verify(null);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain('mismatch release:bundle');
    expect(missing.stderr).toContain('mismatch release:storage-suite');
    expect(missing.leftInTmp).toEqual([]);

    // An empty bundle entry.
    const empty = verify(Buffer.alloc(0));
    expect(empty.status).toBe(1);
    expect(empty.stderr).toContain('mismatch release:storage-suite');

    // The same large fixture without the marker passes, with nothing on stderr.
    const clean = verify(bigBundle(false));
    expect(clean.stderr).toBe('');
    expect(clean.status).toBe(0);
    expect(clean.stdout).toContain('verified com.kobiqx.tallybook (debug)');
    expect(clean.stdout).toContain('verified com.kobiqx.tallybook (release)');
    expect(clean.leftInTmp).toEqual([]);

    // No search reads from a pipe.
    expect(readFileSync(SCRIPT, 'utf8')).not.toMatch(/\|\s*grep\b/);
  },
  TIMEOUT_MS,
);
