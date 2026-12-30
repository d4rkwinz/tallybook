import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { runDeviceSuite, SUITE_MARKER } from './deviceSuite';
import { driverOnHandle, openNodeDatabase } from './nodeDriver';
import { GUARD_CASES } from './storageGuardCases';
import { DEVICE_ONLY_CASES, FIXED_DIGEST, SHARED_CASES, type SuiteEnvironment } from './storageSuite';
import { makeTempDir, type TempDir } from './tempDir';

// The device run on node:sqlite. A "kill" closes every native handle of the
// current "process" without going through the opener, as process death does:
// an open transaction is lost and its journal is rolled back on the next open.

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function launch(lines: string[]) {
  const handles: DatabaseSync[] = [];
  const env: SuiteEnvironment = {
    openDriver: async (name) => {
      const db = openNodeDatabase(tmp.file(name));
      handles.push(db);
      return driverOnHandle(db, () => db.close());
    },
    hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    newId: () => randomUUID(),
  };
  const run = runDeviceSuite({ env, log: (line) => lines.push(line), pause: () => new Promise<never>(() => undefined) });
  const kill = () => {
    for (const db of handles) if (db.isOpen) db.close();
  };
  return { run, kill };
}

async function waitFor(lines: string[], line: string): Promise<void> {
  for (let i = 0; i < 20_000 && !lines.includes(line); i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(lines).toContain(line);
}

const marked = (line: string) => `${SUITE_MARKER} ${line}`;

function sqliteVersion(): string {
  const db = new DatabaseSync(':memory:');
  try {
    return String((db.prepare('SELECT sqlite_version() AS version').get() as { version: string }).version);
  } finally {
    db.close();
  }
}

it('runs every case in five phases across four kills', async () => {
  const first: string[] = [];
  const one = launch(first);
  await waitFor(first, marked('PAUSE before-commit'));
  expect(first.slice(0, 2)).toEqual([marked('start'), marked('phase 1')]);
  for (const name of [...SHARED_CASES.map((c) => c.name), 'operation-id-uuid-v4', 'digest-literal']) {
    expect(first).toContain(marked(`pass ${name}`));
  }
  expect(first).toContain(marked(`digest-literal ${FIXED_DIGEST}`));
  expect(first.filter((line) => line.includes(' fail '))).toEqual([]);
  expect(first).toEqual([
    marked('start'),
    marked('phase 1'),
    marked(`sqlite ${sqliteVersion()}`),
    ...SHARED_CASES.map((c) => marked(`pass ${c.name}`)),
    ...GUARD_CASES.map((c) => marked(`pass ${c.name}`)),
    expect.stringMatching(new RegExp(`^${SUITE_MARKER} operation-id-uuid-v4 [0-9a-f-]{36} [0-9a-f-]{36}$`)),
    marked('pass operation-id-uuid-v4'),
    marked(`digest-literal ${FIXED_DIGEST}`),
    marked('pass digest-literal'),
    marked('PAUSE before-commit'),
  ]);
  expect(statSync(tmp.file('storage-suite-kill-before.db-journal')).size).toBeGreaterThan(0);
  one.kill();

  const second: string[] = [];
  const two = launch(second);
  await waitFor(second, marked('PAUSE after-commit'));
  expect(second).toEqual([
    marked('start'),
    marked('phase 2'),
    marked('pass kill-before-commit'),
    marked('PAUSE after-commit'),
  ]);
  expect(statSync(tmp.file('storage-suite-kill-after.db')).size).toBeGreaterThan(0);
  expect(existsSync(tmp.file('storage-suite-kill-after.db-journal'))).toBe(false);
  two.kill();

  const third: string[] = [];
  const three = launch(third);
  await waitFor(third, marked('PAUSE inside-migration-1'));
  expect(third).toEqual([
    marked('start'),
    marked('phase 3'),
    marked('pass kill-after-commit'),
    marked('PAUSE inside-migration-1'),
  ]);
  expect(statSync(tmp.file('storage-suite-kill-migration.db-journal')).size).toBeGreaterThan(0);
  three.kill();

  const fourth: string[] = [];
  const four = launch(fourth);
  await waitFor(fourth, marked('pass kill-inside-migration-1'));
  const spillPause = new RegExp(`^${SUITE_MARKER} PAUSE before-commit-spilled grow-past=(\\d+) file=storage-suite-kill-spilled\\.db$`);
  for (let i = 0; i < 20_000 && !fourth.some((line) => spillPause.test(line)); i += 1) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  expect(fourth).toEqual([
    marked('start'),
    marked('phase 4'),
    marked('pass kill-inside-migration-1'),
    expect.stringMatching(spillPause),
  ]);
  const growPast = Number(spillPause.exec(fourth[3] ?? '')?.[1]);
  expect(growPast).toBeGreaterThan(0);
  expect(statSync(tmp.file('storage-suite-kill-spilled.db')).size).toBeGreaterThan(growPast);
  expect(statSync(tmp.file('storage-suite-kill-spilled.db-journal')).size).toBeGreaterThan(0);
  four.kill();

  const fifth: string[] = [];
  await launch(fifth).run;
  const total = SHARED_CASES.length + GUARD_CASES.length + DEVICE_ONLY_CASES.length;
  expect(fifth).toEqual([
    marked('start'),
    marked('phase 5'),
    marked('pass kill-before-commit-spilled'),
    marked(`summary: ${total} passed, 0 failed`),
  ]);

  const names = readdirSync(tmp.path);
  expect(names).toContain('storage-suite-state.db');
  expect(names.filter((name) => !name.startsWith('storage-suite-'))).toEqual([]);
}, 120_000);
