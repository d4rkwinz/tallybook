import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SCRIPT = join(__dirname, 'device-storage-suite.sh');
const M = 'tallybook-storage-suite';
const FILE = 'storage-suite-kill-spilled.db';
const PAUSE = `PAUSE before-commit-spilled grow-past=1000 file=${FILE}`;

const FAKE_ADB = `#!/bin/bash
set -eu
S="$FAKE_ADB_DIR"
printf '%s %s\\n' "\${ANDROID_SERIAL:-unset}" "$*" >>"$S/calls"
case "$1" in
  devices)
    if [ -f "$S/devices-fail" ]; then echo "adb: cannot connect to daemon" >&2; exit 1; fi
    if [ -f "$S/devices" ]; then cat "$S/devices"; else printf 'List of devices attached\\nemulator-5554\\tdevice\\n\\n'; fi
    ;;
  logcat)
    if [ "$2" = "-c" ]; then : >"$S/logcat"; exit 0; fi
    exec tail -n +1 -f "$S/logcat"
    ;;
  shell)
    shift
    if [ -f "$S/reads-stdin" ]; then cat >/dev/null; fi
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
      "run-as com.kobiqx.tallybook ls -l files/SQLite")
        if [ -f "$S/hang-ls" ] && [ -f "$S/launches" ]; then echo $$ >"$S/hung-pid"; exec sleep 600; fi
        echo "-rw------- 1 u0_a200 u0_a200 12288 2027-05-31 10:00 ${FILE}" ;;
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

function alive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

afterEach(() => {
  const hung = join(work, 'hung-pid');
  const pid = existsSync(hung) ? Number(readFileSync(hung, 'utf8').trim()) : 0;
  if (pid > 0 && alive(pid)) process.kill(pid, 'SIGKILL');
  rmSync(work, { recursive: true, force: true });
});

function scriptEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ADB: join(work, 'adb'), FAKE_ADB_DIR: work, TMPDIR: work, ...extra };
  if (!('ANDROID_SERIAL' in extra)) delete env.ANDROID_SERIAL;
  return env;
}

function driveLaunches(launches: string[][], extra: Record<string, string>, timeout = 60_000) {
  launches.forEach((lines, index) => writeFileSync(join(work, `launch${index + 1}`), lines.map((l) => `${l}\n`).join('')));
  const logFile = join(work, 'suite.log');
  const run = spawnSync('bash', [SCRIPT, logFile], { encoding: 'utf8', env: scriptEnv(extra), timeout });
  const read = (name: string) => (existsSync(join(work, name)) ? readFileSync(join(work, name), 'utf8') : '');
  return { status: run.status, log: read('suite.log'), calls: read('calls').split('\n').filter(Boolean) };
}

const PHASES = [
  [`${M} start`, `${M} phase 1`, `${M} pass a shared case`, `${M} pass a guard case`, `${M} PAUSE before-commit`],
  [`${M} start`, `${M} phase 2`, `${M} pass kill-before-commit`, `${M} PAUSE after-commit`],
  [`${M} start`, `${M} phase 3`, `${M} pass kill-after-commit`, `${M} summary: 4 passed, 0 failed`],
];

it('keeps every line of a chunk when adb shell reads its standard input', () => {
  writeFileSync(join(work, 'reads-stdin'), '');
  const run = driveLaunches(PHASES, { STORAGE_SUITE_TIMEOUT: '20' });
  expect(run.log).toContain(`${M} PAUSE before-commit`);
  expect(run.log).toContain('killed process 1001');
  expect(run.log).toContain('killed process 1002');
  expect(run.log).toContain('storage suite passed: 4 passed, 0 failed');
  expect(run.status).toBe(0);
});

it('fails, naming the phase, when no suite line comes for the idle limit', () => {
  const run = driveLaunches([[`${M} start`, `${M} phase 1`, `${M} pass a shared case`]], {
    STORAGE_SUITE_TIMEOUT: '20',
    STORAGE_SUITE_IDLE_TIMEOUT: '3',
  });
  expect(run.status).toBe(1);
  expect(run.log).toContain('no suite line for 3 s in phase 1, waiting for a PAUSE or summary line');
});

it('fails, naming the call and the phase, when an adb call does not return, and leaves no process behind', () => {
  writeFileSync(join(work, 'hang-ls'), '');
  const run = driveLaunches([[`${M} start`, `${M} phase 1`, `${M} PAUSE before-commit`]], {
    STORAGE_SUITE_TIMEOUT: '20',
    STORAGE_SUITE_CALL_TIMEOUT: '2',
  }, 30_000);
  expect(run.status).toBe(1);
  expect(run.log).toContain(
    "the adb call 'adb shell run-as com.kobiqx.tallybook ls -l files/SQLite' did not return within 2 s in phase 1",
  );
  expect(alive(Number(readFileSync(join(work, 'hung-pid'), 'utf8').trim()))).toBe(false);
});

describe('runs only on one emulator', () => {
  const refuse = (devices: string | null, serial: string | null) => {
    if (devices !== null) writeFileSync(join(work, 'devices'), devices);
    return driveLaunches(PHASES, serial === null ? { STORAGE_SUITE_TIMEOUT: '20' } : { STORAGE_SUITE_TIMEOUT: '20', ANDROID_SERIAL: serial });
  };
  const listed = (...rows: string[]) => `List of devices attached\n${rows.map((r) => `${r}\n`).join('')}\n`;

  it('refuses an ANDROID_SERIAL that is not an emulator before any adb call', () => {
    const run = refuse(null, 'R58M12345AB');
    expect(run.status).not.toBe(0);
    expect(run.log).toContain('ANDROID_SERIAL is R58M12345AB, not emulator-<port>');
    expect(run.calls).toEqual([]);
  });

  it.each([
    ['a phone', listed('R58M12345AB\tdevice')],
    ['two emulators', listed('emulator-5554\tdevice', 'emulator-5556\tdevice')],
    ['an emulator and an unauthorized phone', listed('emulator-5554\tdevice', 'R58M12345AB\tunauthorized')],
    ['an offline emulator', listed('emulator-5554\toffline')],
  ])('refuses %s without ANDROID_SERIAL, after adb devices only', (_what, devices) => {
    const run = refuse(devices, null);
    expect(run.status).not.toBe(0);
    expect(run.log).toContain('set ANDROID_SERIAL=emulator-<port>');
    expect(run.calls).toEqual(['unset devices']);
  });

  it('sends every call to the one emulator that adb devices lists', () => {
    const run = refuse(listed('emulator-5554\tdevice'), null);
    expect(run.status).toBe(0);
    expect(run.calls[0]).toBe('unset devices');
    expect(run.calls.slice(1).length).toBeGreaterThan(5);
    expect(run.calls.slice(1).filter((call) => !call.startsWith('emulator-5554 '))).toEqual([]);
  });

  it.each([
    ['fails', null],
    ['lists nothing', listed()],
  ])('sends every later call to emulator-5554 when adb devices %s', (_what, devices) => {
    if (devices === null) writeFileSync(join(work, 'devices-fail'), '');
    const run = refuse(devices, null);
    expect(run.status).toBe(0);
    expect(run.log).toContain('every call goes to emulator-5554');
    expect(run.calls[0]).toBe('unset devices');
    expect(run.calls.slice(1).length).toBeGreaterThan(5);
    expect(run.calls.slice(1).filter((call) => !call.startsWith('emulator-5554 '))).toEqual([]);
  });

  it('uses an ANDROID_SERIAL that names an emulator without listing devices', () => {
    const run = refuse(listed('R58M12345AB\tdevice'), 'emulator-5556');
    expect(run.status).toBe(0);
    expect(run.calls.filter((call) => !call.startsWith('emulator-5556 '))).toEqual([]);
    expect(run.calls.some((call) => call.endsWith(' devices'))).toBe(false);
  });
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
    env: scriptEnv({ STORAGE_SUITE_TIMEOUT: '30' }),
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
