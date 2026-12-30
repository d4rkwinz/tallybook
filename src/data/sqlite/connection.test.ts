import { DatabaseSync } from 'node:sqlite';

import { createCachedFactory } from '../testing/cachedFactory';
import { createFaultFactory, withFaults } from '../testing/faultDriver';
import { openNodeDriver } from '../testing/nodeDriver';
import { makeTempDir, type TempDir } from '../testing/tempDir';
import { openConnection } from './connection';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

it('sets foreign keys and synchronous EXTRA outside a transaction, reads them and journal_mode delete back, and fails when one does not read back', async () => {
  // On a driver whose foreign keys start off.
  const file = tmp.file('ledger.db');
  const factory = createFaultFactory(() => openNodeDriver(file));
  const driver = await openConnection(factory.open);
  const opened = factory.drivers[0];
  expect(opened.calls).toEqual([
    'inTransaction',
    'PRAGMA foreign_keys = ON',
    'PRAGMA synchronous = EXTRA',
    'PRAGMA foreign_keys',
    'PRAGMA synchronous',
    'PRAGMA journal_mode',
  ]);
  expect(await driver.get('PRAGMA foreign_keys')).toEqual({ foreign_keys: 1 });
  expect(await driver.get('PRAGMA synchronous')).toEqual({ synchronous: 3 });
  expect(await driver.get('PRAGMA journal_mode')).toEqual({ journal_mode: 'delete' });
  expect(await driver.inTransaction()).toBe(false);
  await driver.close();

  // Each value that does not read back fails the open and closes the driver.
  for (const [pragma, row] of [
    ['PRAGMA foreign_keys', { foreign_keys: 0 }],
    ['PRAGMA synchronous', { synchronous: 2 }],
    ['PRAGMA journal_mode', { journal_mode: 'wal' }],
  ] as const) {
    const faulty = createFaultFactory(() => openNodeDriver(file));
    faulty.onOpen((d) => d.answer(new RegExp(`^${pragma}$`), row));
    await expect(openConnection(faulty.open)).rejects.toThrow(pragma.replace('PRAGMA ', ''));
    expect(faulty.drivers[0].closed).toBe(true);
  }

  // A database left in WAL mode is refused, not converted.
  const walFile = tmp.file('wal.db');
  const wal = new DatabaseSync(walFile);
  wal.exec('PRAGMA journal_mode = WAL');
  wal.close();
  const walFactory = createFaultFactory(() => openNodeDriver(walFile));
  await expect(openConnection(walFactory.open)).rejects.toThrow('journal_mode');
  expect(walFactory.drivers[0].closed).toBe(true);
  expect(walFactory.drivers[0].calls).not.toContain('PRAGMA journal_mode = DELETE');

  // A pragma that throws closes the driver too.
  const throwing = createFaultFactory(() => openNodeDriver(file));
  throwing.onOpen((d) => d.failOn('PRAGMA synchronous = EXTRA'));
  await expect(openConnection(throwing.open)).rejects.toThrow(/injected/);
  expect(throwing.drivers[0].closed).toBe(true);

  // A handle that comes back with a transaction open is refused: a pragma
  // inside a transaction would not take effect.
  const cached = createCachedFactory();
  const holder = await cached.open(file);
  await holder.exec('BEGIN IMMEDIATE');
  const shared = createFaultFactory(() => cached.open(file));
  await expect(openConnection(shared.open)).rejects.toThrow(/transaction/);
  expect(shared.drivers[0].calls).toEqual(['inTransaction', 'close']);
  await holder.exec('ROLLBACK');
  await holder.close();
  expect(cached.isOpen(file)).toBe(false);

  // An open that throws is reported as it is.
  const refused = createFaultFactory(() => openNodeDriver(file));
  refused.failOpens(1);
  await expect(openConnection(refused.open)).rejects.toThrow(/injected fault: open/);

  // The settings belong to the connection: a new driver starts with foreign keys off again.
  const real = withFaults(await openNodeDriver(file));
  expect(await real.get('PRAGMA foreign_keys')).toEqual({ foreign_keys: 0 });
  await real.close();
});
