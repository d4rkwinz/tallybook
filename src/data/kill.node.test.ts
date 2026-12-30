import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';

import { createDatabaseOpener } from './openDatabase';
import type { LocalDate } from '../shared/rules/localDate';
import { openNodeDriver } from './testing/nodeDriver';
import { FIXED_COMMAND as KILL_COMMAND } from './testing/storageSuite';
import { makeTempDir, type TempDir } from './testing/tempDir';

// Each test runs src/data/testing/killChild.fixture.ts in a child Jest
// process (--runInBand, so the fixture runs in that process). The fixture
// opens the real opener and repository on a file and kills its own process
// with SIGKILL at a runner hook. This process then checks the file.

const ROOT = join(__dirname, '..', '..');
const JEST = require.resolve('jest/bin/jest');

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function runChild(at: 'before-commit' | 'after-commit' | 'migration', file: string, operationId: string) {
  const child = spawnSync(
    process.execPath,
    [JEST, '--runInBand', '--ci', '--watchman=false', '--testMatch', '**/src/data/testing/killChild.fixture.ts', '--testPathIgnorePatterns', '/node_modules/'],
    {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, TALLYBOOK_KILL_AT: at, TALLYBOOK_KILL_FILE: file, TALLYBOOK_KILL_OPERATION_ID: operationId },
      timeout: 90_000,
    },
  );
  const reached = existsSync(`${file}.reached`) ? readFileSync(`${file}.reached`, 'utf8') : null;
  if (child.signal !== 'SIGKILL') {
    throw new Error(`the child was not killed (status ${child.status}): ${child.stderr.slice(-2000)}`);
  }
  expect(reached).toBe(at);
}

/** Opens the file read-write, so a hot journal is rolled back, and reads what is stored. */
function onDisk(file: string) {
  const db = new DatabaseSync(file);
  try {
    const version = Number((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
    const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[]).map(
      (row) => row.name,
    );
    const integrity = (db.prepare('PRAGMA integrity_check').all() as { integrity_check: string }[]).map((row) => row.integrity_check);
    const count = (table: string) =>
      tables.includes(table) ? Number((db.prepare(`SELECT count(*) AS n FROM ${table}`).get() as { n: number }).n) : null;
    return { version, tables, integrity, entries: count('entry'), receipts: count('mutation') };
  } finally {
    db.close();
  }
}

function retryOpener(file: string) {
  return createDatabaseOpener(() => openNodeDriver(file), {
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => randomUUID(),
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    },
  });
}

it('a process killed before COMMIT stores nothing and the retry stores one entry', async () => {
  const file = tmp.file('kill-before.db');
  const operationId = randomUUID();
  runChild('before-commit', file, operationId);
  expect(existsSync(`${file}-journal`)).toBe(true);

  expect(onDisk(file)).toEqual({ version: 1, tables: ['entry', 'mutation'], integrity: ['ok'], entries: 0, receipts: 0 });

  const opener = retryOpener(file);
  const retried = await opener.repository.createEntry({ operationId, ...KILL_COMMAND });
  expect(retried).toMatchObject({ status: 'committed', replayed: false, entry: { amount: KILL_COMMAND.amount } });
  await opener.close();
  expect(onDisk(file)).toMatchObject({ integrity: ['ok'], entries: 1, receipts: 1 });
}, 120_000);

it('a process killed after COMMIT keeps one entry and the retry returns it', async () => {
  const file = tmp.file('kill-after.db');
  const operationId = randomUUID();
  runChild('after-commit', file, operationId);
  expect(existsSync(`${file}-journal`)).toBe(false);

  expect(onDisk(file)).toEqual({ version: 1, tables: ['entry', 'mutation'], integrity: ['ok'], entries: 1, receipts: 1 });
  const db = new DatabaseSync(file);
  const stored = db.prepare('SELECT resultId FROM mutation WHERE operationId = ?').get(operationId) as { resultId: string };
  db.close();

  const opener = retryOpener(file);
  const retried = await opener.repository.createEntry({ operationId, ...KILL_COMMAND });
  expect(retried).toMatchObject({ status: 'committed', replayed: true, entry: { id: stored.resultId, amount: KILL_COMMAND.amount } });
  await opener.close();
  expect(onDisk(file)).toMatchObject({ entries: 1, receipts: 1 });
}, 120_000);

it('a process killed during migration 1 leaves version 0 and the next open migrates', async () => {
  const file = tmp.file('kill-migration.db');
  runChild('migration', file, randomUUID());
  expect(existsSync(`${file}-journal`)).toBe(true);

  expect(onDisk(file)).toEqual({ version: 0, tables: [], integrity: ['ok'], entries: null, receipts: null });

  const opener = retryOpener(file);
  expect(await opener.settled()).toEqual({ status: 'ready' });
  await opener.close();
  expect(onDisk(file)).toMatchObject({ version: 1, tables: ['entry', 'mutation'], integrity: ['ok'] });
}, 120_000);
