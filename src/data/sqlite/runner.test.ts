import { DatabaseSync } from 'node:sqlite';

import { createCachedFactory } from '../testing/cachedFactory';
import { withFaults, type FaultDriver } from '../testing/faultDriver';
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
    'INSERT INTO t VALUES (?)',
    'INSERT INTO t VALUES (?)',
    'COMMIT',
    'inTransaction',
    'BEGIN IMMEDIATE',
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
  expect(driver.calls).toEqual(['BEGIN IMMEDIATE', 'INSERT INTO t VALUES (1)', 'inTransaction', 'ROLLBACK', 'inTransaction']);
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
