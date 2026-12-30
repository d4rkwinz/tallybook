import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readdirSync, statSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';

import { runDeviceSuite, SUITE_MARKER } from './deviceSuite';
import { driverOnHandle, openNodeDatabase } from './nodeDriver';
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

it('runs every case in three phases across two kills', async () => {
  const first: string[] = [];
  const one = launch(first);
  await waitFor(first, marked('PAUSE before-commit'));
  expect(first.slice(0, 2)).toEqual([marked('start'), marked('phase 1')]);
  for (const name of [...SHARED_CASES.map((c) => c.name), 'operation-id-uuid-v4', 'digest-literal']) {
    expect(first).toContain(marked(`pass ${name}`));
  }
  expect(first).toContain(marked(`digest-literal ${FIXED_DIGEST}`));
  expect(first.filter((line) => line.includes(' fail '))).toEqual([]);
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
  await launch(third).run;
  const total = SHARED_CASES.length + DEVICE_ONLY_CASES.length;
  expect(third).toEqual([
    marked('start'),
    marked('phase 3'),
    marked('pass kill-after-commit'),
    marked(`summary: ${total} passed, 0 failed`),
  ]);

  const names = readdirSync(tmp.path);
  expect(names).toContain('storage-suite-state.db');
  expect(names.filter((name) => !name.startsWith('storage-suite-'))).toEqual([]);
}, 120_000);
