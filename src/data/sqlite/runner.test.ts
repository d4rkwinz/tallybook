import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

import { createCachedFactory } from '../testing/cachedFactory';
import type { LocalDate } from '../../shared/rules/localDate';
import { createDatabaseOpener } from '../openDatabase';
import { createFaultFactory, withFaults, type FaultDriver } from '../testing/faultDriver';
import { openNodeDriver } from '../testing/nodeDriver';
import { makeTempDir, type TempDir } from '../testing/tempDir';
import type { SqlDriver } from './driver';
import { createQueue } from './queue';
import { writeJob } from './runner';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

async function tableDriver(name = 'runner.db'): Promise<FaultDriver> {
  const driver = withFaults(await openNodeDriver(tmp.file(name)));
  await driver.exec('CREATE TABLE t (n INTEGER NOT NULL)');
  driver.calls.length = 0;
  return driver;
}

const count = async (driver: SqlDriver) => (await driver.get<{ n: number }>('SELECT count(*) AS n FROM t'))?.n;

function countOnDisk(file: string): number {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    return Number((db.prepare('SELECT count(*) AS n FROM t').get() as { n: number }).n);
  } finally {
    db.close();
  }
}

it('runs overlapping jobs one after another on the one connection', async () => {
  const driver = await tableDriver();
  const queue = createQueue();
  let closeJob: Promise<void> | undefined;

  const insertTwo = (first: number) => async (d: SqlDriver) => {
    await d.run('INSERT INTO t VALUES (?)', [first]);
    if (!closeJob) closeJob = queue.run(() => driver.close());
    await d.run('INSERT INTO t VALUES (?)', [first + 1]);
    return first;
  };

  const a = queue.run(() => writeJob(driver, insertTwo(1)));
  const b = queue.run(() => writeJob(driver, insertTwo(3)));

  expect(await a).toEqual({ status: 'committed', value: 1, broken: false });
  expect(await b).toEqual({ status: 'committed', value: 3, broken: false });
  await closeJob;
  expect(driver.calls).toEqual([
    'BEGIN IMMEDIATE',
    'inTransaction',
    'INSERT INTO t VALUES (?)',
    'INSERT INTO t VALUES (?)',
    'COMMIT',
    'inTransaction',
    'BEGIN IMMEDIATE',
    'inTransaction',
    'INSERT INTO t VALUES (?)',
    'INSERT INTO t VALUES (?)',
    'COMMIT',
    'inTransaction',
    'close',
  ]);
  expect(countOnDisk(tmp.file('runner.db'))).toBe(4);

  // A job that fails does not stop the queue.
  const failing = queue.run(async () => {
    throw new Error('job failed');
  });
  const after = queue.run(async () => 'next');
  await expect(failing).rejects.toThrow('job failed');
  expect(await after).toBe('next');
});

it('rolls back only a transaction it began and keeps the first error', async () => {
  // Work fails inside its own transaction: one ROLLBACK, and the work's error.
  const driver = await tableDriver();
  const workError = new Error('work failed');
  const failed = await writeJob(driver, async (d) => {
    await d.run('INSERT INTO t VALUES (1)');
    throw workError;
  });
  expect(failed).toEqual({ status: 'not-committed', error: workError, broken: false });
  expect(driver.calls).toEqual(['BEGIN IMMEDIATE', 'inTransaction', 'INSERT INTO t VALUES (1)', 'inTransaction', 'ROLLBACK', 'inTransaction']);
  expect(await count(driver)).toBe(0);

  // ROLLBACK also throws: the result still carries the first error.
  driver.calls.length = 0;
  driver.failOn('ROLLBACK', 'before', 1);
  const both = await writeJob(driver, async (d) => {
    await d.run('INSERT INTO t VALUES (1)');
    throw workError;
  });
  expect(both.status).toBe('not-committed');
  expect(both.status !== 'committed' && both.error).toBe(workError);
  expect(both.broken).toBe(true);
  await driver.exec('ROLLBACK');

  // SQLite already ended the transaction (RAISE(ROLLBACK) in a trigger): no ROLLBACK is sent.
  await driver.exec(
    "CREATE TRIGGER refuse_nine BEFORE INSERT ON t WHEN NEW.n = 9 BEGIN SELECT RAISE(ROLLBACK, 'nine'); END",
  );
  driver.calls.length = 0;
  const ended = await writeJob(driver, async (d) => {
    await d.run('INSERT INTO t VALUES (8)');
    await d.run('INSERT INTO t VALUES (9)');
  });
  expect(ended.status).toBe('not-committed');
  expect(ended.status !== 'committed' && String(ended.error)).toMatch(/nine/);
  expect(ended.broken).toBe(false);
  expect(driver.calls).not.toContain('ROLLBACK');
  expect(await count(driver)).toBe(0);

  // BEGIN fails because another connection holds the write lock: no ROLLBACK.
  const other = new DatabaseSync(tmp.file('runner.db'));
  other.exec('BEGIN IMMEDIATE');
  driver.calls.length = 0;
  const locked = await writeJob(driver, async () => 'never');
  other.exec('ROLLBACK');
  other.close();
  expect(locked.status).toBe('not-committed');
  expect(locked.status !== 'committed' && String(locked.error)).toMatch(/locked/);
  expect(locked.broken).toBe(false);
  expect(driver.calls).toEqual(['BEGIN IMMEDIATE', 'inTransaction']);
  await driver.close();

  // BEGIN fails because another save's transaction is open on the same handle:
  // no ROLLBACK, so that save is not rolled back and still commits.
  const factory = createCachedFactory();
  const file = tmp.file('shared.db');
  const saving = await factory.open(file);
  await saving.exec('CREATE TABLE t (n INTEGER NOT NULL)');
  await saving.exec('BEGIN IMMEDIATE');
  await saving.run('INSERT INTO t VALUES (5)');
  const second = withFaults(await factory.open(file));
  const refused = await writeJob(second, async () => 'never');
  expect(refused.status).toBe('not-committed');
  expect(refused.broken).toBe(true);
  expect(second.calls).toEqual(['BEGIN IMMEDIATE', 'inTransaction']);
  expect(await saving.inTransaction()).toBe(true);
  await saving.exec('COMMIT');
  await second.close();
  await saving.close();
  expect(countOnDisk(file)).toBe(1);
});

it('reports unknown when COMMIT or a later step fails', async () => {
  const driver = await tableDriver();
  const insert = async (d: SqlDriver) => {
    await d.run('INSERT INTO t VALUES (1)');
  };

  // COMMIT throws before committing.
  driver.failOn('COMMIT', 'before', 1);
  const before = await writeJob(driver, insert);
  expect(before.status).toBe('unknown');
  expect(driver.calls.slice(-4)).toEqual(['COMMIT', 'inTransaction', 'ROLLBACK', 'inTransaction']);
  expect(before.broken).toBe(false);
  expect(await count(driver)).toBe(0);

  // COMMIT commits, then throws.
  driver.failOn('COMMIT', 'after', 1);
  const after = await writeJob(driver, insert);
  expect(after.status).toBe('unknown');
  expect(after.broken).toBe(false);
  expect(await count(driver)).toBe(1);

  // A step after COMMIT throws.
  const afterCommitError = new Error('after commit');
  const later = await writeJob(driver, insert, {
    afterCommit: () => {
      throw afterCommitError;
    },
  });
  expect(later).toEqual({ status: 'unknown', error: afterCommitError, broken: false });
  expect(await count(driver)).toBe(2);

  // COMMIT resolves but the transaction is still open.
  driver.failOn('COMMIT', 'noop', 1);
  const open = await writeJob(driver, insert);
  expect(open.status).toBe('unknown');
  expect(open.broken).toBe(true);
  await driver.exec('ROLLBACK');
  await driver.close();

  // A real COMMIT failure: a deferred foreign key is checked at COMMIT.
  const real = withFaults(await openNodeDriver(tmp.file('fk.db')));
  await real.exec('PRAGMA foreign_keys = ON');
  await real.exec('CREATE TABLE parent (id INTEGER PRIMARY KEY)');
  await real.exec(
    'CREATE TABLE child (parentId INTEGER NOT NULL REFERENCES parent (id) DEFERRABLE INITIALLY DEFERRED)',
  );
  const orphan = await writeJob(real, async (d) => {
    await d.run('INSERT INTO child VALUES (42)');
  });
  expect(orphan.status).toBe('unknown');
  expect(orphan.status !== 'committed' && String(orphan.error)).toMatch(/FOREIGN KEY/);
  expect(orphan.broken).toBe(false);
  expect(await real.inTransaction()).toBe(false);
  expect(await real.get('SELECT count(*) AS n FROM child')).toEqual({ n: 0 });
  await real.close();
});

const saveEntry = (id: string) => async (d: SqlDriver) => {
  await d.run(
    "INSERT INTO entry VALUES (?, (SELECT coalesce(max(seq), 0) + 1 FROM entry), 'expense', 45000, 'VND', 'food', '2027-05-19', '', 0, 1)",
    [id],
  );
  await d.run("INSERT INTO mutation VALUES (?, 'create-entry', 'digest', ?, 0)", [`op-${id}`, id]);
  return id;
};

function storedOnDisk(file: string): string[] {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const entries = db.prepare('SELECT id FROM entry ORDER BY seq').all() as { id: string }[];
    const receipts = db.prepare('SELECT resultId FROM mutation ORDER BY resultId').all() as { resultId: string }[];
    expect(receipts.map((r) => r.resultId).sort()).toEqual(entries.map((e) => e.id).sort());
    return entries.map((e) => e.id);
  } finally {
    db.close();
  }
}

async function readyOpener(name: string) {
  const file = tmp.file(name);
  const cached = createCachedFactory();
  const factory = createFaultFactory(() => cached.open(file));
  const opener = createDatabaseOpener(factory.open, {
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => randomUUID(),
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    },
  });
  await opener.settled();
  expect(opener.getState().status).toBe('ready');
  return { file, cached, factory, opener, old: factory.drivers[0] };
}

type Case = {
  name: string;
  arm?: (d: FaultDriver) => void;
  /** Faults armed from inside the work, after BEGIN ran normally. */
  armInWork?: (d: FaultDriver) => void;
  workThrows?: boolean;
  status: 'not-committed' | 'unknown';
  kept: boolean;
  rollbackSent?: boolean;
};

const cases: Case[] = [
  { name: 'COMMIT and ROLLBACK both throw', arm: (d) => (d.failOn('COMMIT'), d.failOn('ROLLBACK')), status: 'unknown', kept: false },
  { name: 'inTransaction stays true after ROLLBACK', armInWork: (d) => d.inTransactionFault(true), workThrows: true, status: 'not-committed', kept: false, rollbackSent: true },
  { name: 'inTransaction throws after ROLLBACK', armInWork: (d) => (d.inTransactionFault(true, 1), d.inTransactionFault('throw')), workThrows: true, status: 'not-committed', kept: false, rollbackSent: true },
  { name: 'inTransaction throws after a work error', armInWork: (d) => d.inTransactionFault('throw'), workThrows: true, status: 'not-committed', kept: false, rollbackSent: false },
  { name: 'COMMIT resolves with the transaction open', arm: (d) => d.failOn('COMMIT', 'noop', 1), status: 'unknown', kept: false },
  { name: 'inTransaction throws after COMMIT', armInWork: (d) => d.inTransactionFault('throw'), status: 'unknown', kept: true },
  { name: 'BEGIN throws with a transaction open', arm: (d) => d.failOn('BEGIN', 'after', 1), status: 'not-committed', kept: false, rollbackSent: false },
  { name: 'BEGIN and inTransaction throw', arm: (d) => (d.failOn('BEGIN', 'before', 1), d.inTransactionFault('throw')), status: 'not-committed', kept: false, rollbackSent: false },
];

it('replaces a broken connection before the next job', async () => {
  for (const c of cases) {
    const { file, cached, factory, opener, old } = await readyOpener(`${c.name.replace(/\W+/g, '-')}.db`);
    c.arm?.(old);

    const broken = opener.write(async (d) => {
      await saveEntry('broken')(d);
      c.armInWork?.(old);
      if (c.workThrows) throw new Error('work failed');
      return 'broken';
    });
    // Queued before the broken job settles: it must run on a new connection.
    let seenByNext: { oldClosed: boolean; onNew: boolean; handles: number } | undefined;
    const next = opener.write(async (d) => {
      seenByNext = { oldClosed: old.closed, onNew: d === factory.drivers[1], handles: cached.opens(file) };
      return saveEntry('next')(d);
    });

    const result = await broken;
    expect({ name: c.name, status: result.status, broken: result.broken }).toEqual({ name: c.name, status: c.status, broken: true });
    expect({ name: c.name, next: await next }).toEqual({ name: c.name, next: { status: 'committed', value: 'next', broken: false } });
    expect({ name: c.name, ...seenByNext }).toEqual({ name: c.name, oldClosed: true, onNew: true, handles: 2 });
    expect(old.calls.at(-1)).toBe('close');
    if (c.rollbackSent !== undefined) expect({ name: c.name, rollback: old.calls.includes('ROLLBACK') }).toEqual({ name: c.name, rollback: c.rollbackSent });

    // The new connection and a separate one agree on what is stored.
    const receipts = await opener.read((d) => d.all<{ operationId: string }>('SELECT operationId FROM mutation ORDER BY operationId'));
    expect({ name: c.name, receipts: receipts.map((r) => r.operationId) }).toEqual({
      name: c.name,
      receipts: c.kept ? ['op-broken', 'op-next'] : ['op-next'],
    });
    expect(opener.getState().status).toBe('ready');

    // resolveOperation answers from the new connection, and a new save commits.
    const resolved = await opener.repository.resolveOperation('op-broken');
    expect({ name: c.name, resolved: resolved.status }).toEqual({ name: c.name, resolved: c.kept ? 'committed' : 'not-committed' });
    const fresh = await opener.repository.createEntry({
      operationId: randomUUID(),
      kind: 'expense',
      amount: 45000,
      categoryCode: 'food',
      localDate: '2027-05-19',
      description: 'Cà phê',
    });
    if (fresh.status !== 'committed' || !fresh.entry) throw new Error(`${c.name}: the new save did not commit`);
    await opener.close();
    expect({ name: c.name, stored: storedOnDisk(file) }).toEqual({
      name: c.name,
      stored: [...(c.kept ? ['broken'] : []), 'next', fresh.entry.id],
    });
  }

  // The new connection cannot be opened: the opener is failed and no job runs on the old one.
  {
    const { file, factory, opener, old } = await readyOpener('reopen.db');
    old.failOn('COMMIT');
    old.failOn('ROLLBACK');
    factory.failOpens(1);
    const states: string[] = [];
    opener.subscribe((s) => states.push(s.status));

    const broken = opener.write(saveEntry('broken'));
    const queuedWrite = opener.write(saveEntry('queued'));
    const queuedRead = opener.read((d) => d.all('SELECT id FROM entry'));

    expect((await broken).status).toBe('unknown');
    const write = await queuedWrite;
    expect(write.status).toBe('not-committed');
    expect(write.status !== 'committed' && String(write.error)).toMatch(/not ready/);
    await expect(queuedRead).rejects.toThrow(/not ready/);
    expect(states).toEqual(['opening', 'failed']);
    expect(old.calls.at(-1)).toBe('close');
    expect(factory.drivers).toHaveLength(1);

    await opener.retry();
    expect(opener.getState().status).toBe('ready');
    expect((await opener.write(saveEntry('after-retry'))).status).toBe('committed');
    expect(old.calls.at(-1)).toBe('close');
    await opener.close();
    expect(storedOnDisk(file)).toEqual(['after-retry']);
  }
});
