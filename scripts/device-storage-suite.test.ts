import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// scripts/device-storage-suite.sh against a fake adb: am start starts a new
// "process" and writes that launch's suite lines to the fake logcat; run-as
// kill -9 and am force-stop end the process.

const SCRIPT = join(__dirname, 'device-storage-suite.sh');
const M = 'tallybook-storage-suite';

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
        echo "Starting: Intent { cmp=com.kobiqx.tallybook/.MainActivity }"
        if [ -f "$S/launch$n" ]; then cat "$S/launch$n" >>"$S/logcat"; fi
        ;;
      "run-as com.kobiqx.tallybook kill -9 "*) : >"$S/pid" ;;
      "run-as com.kobiqx.tallybook ls -l files/SQLite") echo "-rw------- 1 u0_a200 u0_a200 12288 2027-05-31 10:00 storage-suite-state.db" ;;
      'run-as com.kobiqx.tallybook sh -c "rm -f files/SQLite/storage-suite-*"') : ;;
      *) echo "fake adb: unknown shell command: $*" >&2; exit 9 ;;
    esac
    ;;
  *) echo "fake adb: unknown command: $*" >&2; exit 9 ;;
esac
`;

let work = '';

beforeEach(() => {
  work = mkdtempSync(join(tmpdir(), 'device-suite-'));
  writeFileSync(join(work, 'adb'), FAKE_ADB);
  chmodSync(join(work, 'adb'), 0o755);
});

afterEach(() => {
  rmSync(work, { recursive: true, force: true });
});

function drive(launches: string[][]) {
  launches.forEach((lines, index) => writeFileSync(join(work, `launch${index + 1}`), lines.map((l) => `${l}\n`).join('')));
  const logFile = join(work, 'suite.log');
  const run = spawnSync('bash', [SCRIPT, logFile], {
    encoding: 'utf8',
    env: { ...process.env, ADB: join(work, 'adb'), FAKE_ADB_DIR: work, STORAGE_SUITE_TIMEOUT: '30', TMPDIR: work },
    timeout: 60_000,
  });
  return { status: run.status, log: readFileSync(logFile, 'utf8'), calls: readFileSync(join(work, 'calls'), 'utf8') };
}

it('drives three phases across two kills and checks the first lines', () => {
  const passed = drive([
    [`${M} start`, `${M} phase 1`, `${M} pass a shared case`, `${M} PAUSE before-commit`],
    [`${M} start`, `${M} phase 2`, `${M} pass kill-before-commit`, `${M} PAUSE after-commit`],
    [`${M} start`, `${M} phase 3`, `${M} pass kill-after-commit`, `${M} summary: 3 passed, 0 failed`],
  ]);
  expect(passed.status).toBe(0);
  const log = passed.log;
  const order = [
    'run-as com.kobiqx.tallybook sh -c "rm -f files/SQLite/storage-suite-*"',
    '$ adb logcat -c',
    '$ adb shell am start -n com.kobiqx.tallybook/.MainActivity',
    `${M} start`,
    `${M} phase 1`,
    'process 1001',
    `${M} PAUSE before-commit`,
    'storage-suite-state.db',
    'killed process 1001 with run-as kill -9',
    `${M} phase 2`,
    'process 1002',
    `${M} PAUSE after-commit`,
    'killed process 1002 with run-as kill -9',
    `${M} phase 3`,
    'process 1003',
    `${M} summary: 3 passed, 0 failed`,
    'exit 0',
  ];
  let at = -1;
  for (const text of order) {
    const next = log.indexOf(text, at + 1);
    expect({ text, found: next > at }).toEqual({ text, found: true });
    at = next;
  }
  expect(passed.calls.indexOf('logcat -c')).toBeLessThan(passed.calls.indexOf('shell am start'));

  // A first phase line other than phase 1 (files left by an aborted run) fails.
  rmSync(join(work, 'launches'), { force: true });
  rmSync(join(work, 'pid'), { force: true });
  const stale = drive([[`${M} start`, `${M} phase 2`, `${M} pass kill-before-commit`]]);
  expect(stale.status).toBe(1);
  expect(stale.log).toContain('the first phase line is not phase 1');

  // A summary with a failure fails.
  rmSync(join(work, 'launches'), { force: true });
  const failed = drive([[`${M} start`, `${M} phase 1`, `${M} fail a case: broken`, `${M} summary: 0 passed, 1 failed`]]);
  expect(failed.status).toBe(1);
  expect(failed.log).toContain('storage suite failed');
}, 120_000);
