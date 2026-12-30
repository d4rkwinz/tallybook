import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = join(__dirname, 'device-storage-suite.sh');
const M = 'tallybook-storage-suite';
const FILE = 'storage-suite-kill-spilled.db';
const PAUSE = `PAUSE before-commit-spilled grow-past=1000 file=${FILE}`;

const FAKE_ADB = `#!/bin/bash
set -eu
S="$FAKE_ADB_DIR"
printf '%s\\n' "$*" >>"$S/calls"
case "$1" in
  logcat)
    if [ "$2" = "-c" ]; then : >"$S/logcat"; exit 0; fi
    exec tail -n +1 -f "$S/logcat"
    ;;
  shell)
    shift
    case "$*" in
      "getprop ro.build.fingerprint") echo "fake/device:16/fingerprint" ;;
      "pidof com.kobiqx.tallybook") if [ -s "$S/pid" ]; then cat "$S/pid"; else exit 1; fi ;;
      "am force-stop com.kobiqx.tallybook") : >"$S/pid" ;;
      "am start -n com.kobiqx.tallybook/.MainActivity")
        n=$(( $(cat "$S/launches" 2>/dev/null || echo 0) + 1 ))
        echo "$n" >"$S/launches"
        echo "$((1000 + n))" >"$S/pid"
        if [ -f "$S/launch$n" ]; then cat "$S/launch$n" >>"$S/logcat"; fi
        ;;
      "run-as com.kobiqx.tallybook kill -9 "*) : >"$S/pid" ;;
      "run-as com.kobiqx.tallybook ls -l files/SQLite") echo "-rw------- 1 u0_a200 u0_a200 12288 2027-05-31 10:00 ${FILE}" ;;
      "run-as com.kobiqx.tallybook stat -c %s files/SQLite/"*)
        name="\${@: -1}"
        name="\${name##*/}"
        if [ -f "$S/statfail-$name" ]; then echo "stat: cannot stat" >&2; exit 1; fi
        cat "$S/stat-$name"
        ;;
      'run-as com.kobiqx.tallybook sh -c "rm -f files/SQLite/storage-suite-*"') : ;;
      *) echo "fake adb: unknown shell command: $*" >&2; exit 9 ;;
    esac
    ;;
  *) echo "fake adb: unknown command: $*" >&2; exit 9 ;;
esac
`;

let work = '';

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'device-spill-'));
  writeFileSync(join(work, 'adb'), FAKE_ADB);
  chmodSync(join(work, 'adb'), 0o755);
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

type Stat = string | 'fails';

function drive(file: Stat, journal: Stat) {
  for (const name of ['launches', 'pid', 'calls', `statfail-${FILE}`, `statfail-${FILE}-journal`]) {
    rmSync(join(work, name), { force: true });
  }
  const arrange = (name: string, stat: Stat) => {
    if (stat === 'fails') writeFileSync(join(work, `statfail-${name}`), '');
    else writeFileSync(join(work, `stat-${name}`), `${stat}\n`);
  };
  arrange(FILE, file);
  arrange(`${FILE}-journal`, journal);
  const launches = [
    [`${M} start`, `${M} phase 1`, `${M} pass a shared case`, `${M} ${PAUSE}`],
    [`${M} start`, `${M} phase 2`, `${M} pass kill-before-commit-spilled`, `${M} summary: 2 passed, 0 failed`],
  ];
  launches.forEach((lines, index) => writeFileSync(join(work, `launch${index + 1}`), lines.map((l) => `${l}\n`).join('')));
  const logFile = join(work, 'suite.log');
  const run = spawnSync('bash', [SCRIPT, logFile], {
    encoding: 'utf8',
    env: { ...process.env, ADB: join(work, 'adb'), FAKE_ADB_DIR: work, STORAGE_SUITE_TIMEOUT: '30', TMPDIR: work },
    timeout: 60_000,
  });
  return { status: run.status, log: readFileSync(logFile, 'utf8') };
}

it('fails a spill pause when the database file did not grow and goes on when it did', () => {
  const grew = drive('1339392', '8720');
  expect(grew.status).toBe(0);
  expect(grew.log).toContain(`spill-check ${FILE} size=1339392 grow-past=1000 journal=8720 ok`);
  expect(grew.log).toContain('storage suite passed: 2 passed, 0 failed');

  const failures: [string, Stat, Stat][] = [
    ['not larger', '1000', '8720'],
    ['empty journal', '1339392', '0'],
    ['stat of the file fails', 'fails', '8720'],
    ['stat of the journal fails', '1339392', 'fails'],
    ['not a number', 'twelve', '8720'],
    ['journal not a number', '1339392', ''],
  ];
  for (const [what, file, journal] of failures) {
    const run = drive(file, journal);
    expect({ what, status: run.status }).toEqual({ what, status: 1 });
    expect({ what, named: run.log.includes('PAUSE before-commit-spilled:') }).toEqual({ what, named: true });
    expect({ what, ok: run.log.includes('spill-check') }).toEqual({ what, ok: false });
    expect({ what, summary: run.log.includes('phase 2') }).toEqual({ what, summary: false });
  }
}, 120_000);
