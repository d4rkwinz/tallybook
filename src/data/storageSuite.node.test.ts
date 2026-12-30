import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

import type { LocalMonth } from '../shared/rules/localDate';
import { openNodeDriver } from './testing/nodeDriver';
import {
  openSuiteDatabase,
  runStorageCase,
  SHARED_CASES,
  SUITE_PREFIX,
  type SuiteEnvironment,
} from './testing/storageSuite';
import { makeTempDir, type TempDir } from './testing/tempDir';

// The shared storage cases on node:sqlite, one Jest test per case with the
// case's name, each on a fresh temporary directory. The device runs the same
// cases on expo-sqlite.

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function nodeEnvironment(): SuiteEnvironment {
  return {
    openDriver: (name) => openNodeDriver(tmp.file(name)),
    hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    newId: () => randomUUID(),
  };
}

SHARED_CASES.forEach((storageCase, index) => {
  it(storageCase.name, () => runStorageCase(storageCase, nodeEnvironment(), `case-${index}`), 60_000);
});

it('a locked database refuses the save without breaking the connection', async () => {
  const name = `${SUITE_PREFIX}locked.db`;
  const store = openSuiteDatabase(nodeEnvironment(), name);
  expect((await store.opener.settled()).status).toBe('ready');
  const driver = store.current();

  const other = new DatabaseSync(tmp.file(name), { timeout: 0 });
  other.exec('BEGIN IMMEDIATE');
  const create = {
    operationId: randomUUID(),
    kind: 'expense',
    amount: 45000,
    categoryCode: 'food',
    localDate: '2027-05-19',
    description: 'Cà phê',
  };
  driver.calls.length = 0;
  expect(await store.repository.createEntry(create)).toEqual({ status: 'not-committed', reason: 'storage-error' });
  expect(driver.calls).toEqual(['BEGIN IMMEDIATE', 'inTransaction']);
  expect(store.factory.drivers).toHaveLength(1);
  expect(store.opener.getState().status).toBe('ready');

  // Reads still work while the lock is held.
  expect(await store.repository.listMonth('2027-05' as LocalMonth)).toEqual({ ok: true, entries: [] });

  other.exec('ROLLBACK');
  other.close();
  const saved = await store.repository.createEntry(create);
  expect(saved).toMatchObject({ status: 'committed', replayed: false, entry: { amount: 45000 } });
  expect(store.factory.drivers).toHaveLength(1);
  await store.opener.close();
});
