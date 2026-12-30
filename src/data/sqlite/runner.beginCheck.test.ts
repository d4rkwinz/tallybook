import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

import type { LocalDate } from '../../shared/rules/localDate';
import { createDatabaseOpener } from '../openDatabase';
import { createCachedFactory } from '../testing/cachedFactory';
import { createFaultFactory, withFaults, type FaultDriver } from '../testing/faultDriver';
import { openNodeDriver } from '../testing/nodeDriver';
import { FIXED_COMMAND } from '../testing/storageSuite';
import { makeTempDir, type TempDir } from '../testing/tempDir';
import { writeJob } from './runner';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

type BeginCase = { name: string; arm: (driver: FaultDriver) => void };

const silentBegin: BeginCase = { name: 'BEGIN resolves without a transaction', arm: (d) => d.failOn('BEGIN', 'noop', 1) };
const throwingCheck: BeginCase = {
  name: 'BEGIN resolves and inTransaction throws',
  arm: (d) => d.inTransactionFault('throw', 1),
};

async function throughTheRunner(c: BeginCase, file: string): Promise<void> {
  const driver = withFaults(await openNodeDriver(file));
  await driver.exec('CREATE TABLE t (n INTEGER NOT NULL)');
  driver.calls.length = 0;
  c.arm(driver);
  const work = jest.fn(async () => {
    await driver.run('INSERT INTO t VALUES (1)');
    return 'done';
  });

  const result = await writeJob(driver, work);

  expect({ name: c.name, status: result.status, broken: result.broken }).toEqual({
    name: c.name,
    status: 'not-committed',
    broken: true,
  });
  expect({ name: c.name, workCalls: work.mock.calls.length }).toEqual({ name: c.name, workCalls: 0 });
  expect({ name: c.name, calls: driver.calls }).toEqual({ name: c.name, calls: ['BEGIN IMMEDIATE', 'inTransaction'] });
  await driver.close();
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    expect(db.prepare('SELECT count(*) AS n FROM t').get()).toEqual({ n: 0 });
  } finally {
    db.close();
  }
}

function storedOnDisk(file: string): { entries: number; receipts: string[] } {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const entries = db.prepare('SELECT count(*) AS n FROM entry').get() as { n: number };
    const receipts = db.prepare('SELECT operationId FROM mutation ORDER BY operationId').all() as { operationId: string }[];
    return { entries: Number(entries.n), receipts: receipts.map((r) => r.operationId) };
  } finally {
    db.close();
  }
}

async function throughTheOpener(c: BeginCase, file: string): Promise<void> {
  const cached = createCachedFactory();
  const factory = createFaultFactory(() => cached.open(file));
  const opener = createDatabaseOpener(factory.open, {
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => `entry-${factory.drivers.length}`,
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    },
  });
  expect(await opener.settled()).toEqual({ status: 'ready' });
  const old = factory.drivers[0];
  if (!old) throw new Error('no driver was opened');
  c.arm(old);
  const operationId = 'op-begin-check';
  const command = { ...FIXED_COMMAND, operationId };

  const first = await opener.repository.createEntry(command);

  expect({ name: c.name, first }).toEqual({ name: c.name, first: { status: 'not-committed', reason: 'storage-error' } });
  expect({ name: c.name, rollback: old.calls.includes('ROLLBACK') }).toEqual({ name: c.name, rollback: false });
  expect({ name: c.name, oldClosed: old.closed, drivers: factory.drivers.length }).toEqual({
    name: c.name,
    oldClosed: true,
    drivers: 2,
  });
  expect(await opener.settled()).toEqual({ status: 'ready' });
  expect({ name: c.name, resolved: await opener.repository.resolveOperation(operationId) }).toEqual({
    name: c.name,
    resolved: { status: 'not-committed' },
  });
  expect({ name: c.name, stored: storedOnDisk(file) }).toEqual({ name: c.name, stored: { entries: 0, receipts: [] } });

  const again = await opener.repository.createEntry(command);
  expect({ name: c.name, again: again.status, replayed: again.status === 'committed' && again.replayed }).toEqual({
    name: c.name,
    again: 'committed',
    replayed: false,
  });
  await opener.close();
  expect({ name: c.name, stored: storedOnDisk(file) }).toEqual({
    name: c.name,
    stored: { entries: 1, receipts: [operationId] },
  });
}

async function checkBoth(c: BeginCase, label: string): Promise<void> {
  await throughTheRunner(c, tmp.file(`${label}-runner.db`));
  await throughTheOpener(c, tmp.file(`${label}-opener.db`));
}

it('a BEGIN that resolves without a transaction ends not-committed before the work and replaces the connection', async () => {
  await checkBoth(silentBegin, 'named-silent');
  await checkBoth(throwingCheck, 'named-throwing');
});

it('a silent BEGIN ends not-committed before the work, through the runner and through the opener', async () => {
  await checkBoth(silentBegin, 'silent');
});

it('a resolved BEGIN followed by a throwing inTransaction ends not-committed before the work, through the runner and through the opener', async () => {
  await checkBoth(throwingCheck, 'throwing');
});
