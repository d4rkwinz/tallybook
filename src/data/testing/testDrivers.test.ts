import { DatabaseSync } from 'node:sqlite';

import { createCachedFactory } from './cachedFactory';
import { createFaultFactory, withFaults } from './faultDriver';
import { openNodeDriver } from './nodeDriver';
import { makeTempDir, type TempDir } from './tempDir';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

describe('nodeDriver', () => {
  it('opens with foreign keys off and no busy timeout, and yields before each call', async () => {
    const driver = await openNodeDriver(tmp.file('a.db'));

    expect(await driver.get('PRAGMA foreign_keys')).toEqual({ foreign_keys: 0 });
    expect(await driver.get('PRAGMA busy_timeout')).toEqual({ timeout: 0 });

    let settled = false;
    const pending = driver.exec('SELECT 1').then(() => {
      settled = true;
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(settled).toBe(false);
    await pending;
    expect(settled).toBe(true);

    await driver.exec('CREATE TABLE t (n INTEGER) STRICT');
    expect(await driver.run('INSERT INTO t VALUES (?)', [7])).toEqual({ changes: 1, lastInsertRowId: 1 });
    expect(await driver.get('SELECT n FROM t WHERE n = ?', [8])).toBeNull();
    expect(await driver.all('SELECT n FROM t')).toEqual([{ n: 7 }]);
    expect(await driver.inTransaction()).toBe(false);
    await driver.exec('BEGIN IMMEDIATE');
    expect(await driver.inTransaction()).toBe(true);
    await driver.exec('ROLLBACK');
    await driver.close();
    await expect(driver.get('SELECT 1')).rejects.toThrow();
  });

  it('fails a locked BEGIN IMMEDIATE at once', async () => {
    const file = tmp.file('locked.db');
    const driver = await openNodeDriver(file);
    await driver.exec('CREATE TABLE t (n INTEGER)');
    const other = new DatabaseSync(file);
    other.exec('BEGIN IMMEDIATE');
    const start = Date.now();
    await expect(driver.exec('BEGIN IMMEDIATE')).rejects.toThrow(/locked/);
    expect(Date.now() - start).toBeLessThan(500);
    other.exec('ROLLBACK');
    other.close();
    await driver.close();
  });
});

describe('cachedFactory', () => {
  it('returns the same handle for a name that is still open and closes it with the last reference', async () => {
    const factory = createCachedFactory();
    const file = tmp.file('cached.db');

    const a = await factory.open(file);
    const b = await factory.open(file);
    expect(factory.opens(file)).toBe(1);

    await a.exec('BEGIN IMMEDIATE');
    expect(await b.inTransaction()).toBe(true);
    await a.exec('ROLLBACK');

    await a.close();
    await a.close();
    expect(factory.isOpen(file)).toBe(true);
    await expect(a.get('SELECT 1')).rejects.toThrow(/closed/);
    expect(await b.get('SELECT 1 AS one')).toEqual({ one: 1 });

    await b.close();
    expect(factory.isOpen(file)).toBe(false);

    const c = await factory.open(file);
    expect(factory.opens(file)).toBe(2);
    await c.close();
  });

  it('rolls back an open transaction when the last reference closes', async () => {
    const factory = createCachedFactory();
    const file = tmp.file('rollback.db');
    const a = await factory.open(file);
    await a.exec('CREATE TABLE t (n INTEGER)');
    await a.exec('BEGIN IMMEDIATE');
    await a.run('INSERT INTO t VALUES (1)');
    await a.close();

    const b = await factory.open(file);
    expect(await b.get('SELECT count(*) AS n FROM t')).toEqual({ n: 0 });
    await b.close();
  });
});

describe('faultDriver', () => {
  it('throws before or after a statement, skips one, answers a read and fakes inTransaction', async () => {
    const driver = withFaults(await openNodeDriver(tmp.file('f.db')));
    await driver.exec('CREATE TABLE t (n INTEGER)');

    driver.failOn('BEGIN', 'after', 1);
    await expect(driver.exec('BEGIN IMMEDIATE')).rejects.toThrow(/injected/);
    expect(await driver.inTransaction()).toBe(true);

    driver.failOn('INSERT', 'before', 1);
    await expect(driver.run('INSERT INTO t VALUES (1)')).rejects.toThrow(/injected/);
    expect(await driver.get('SELECT count(*) AS n FROM t')).toEqual({ n: 0 });

    driver.failOn(/^commit/i, 'noop', 1);
    await driver.exec('COMMIT');
    expect(await driver.inTransaction()).toBe(true);
    await driver.exec('COMMIT');
    expect(await driver.inTransaction()).toBe(false);

    driver.inTransactionFault('throw', 1);
    await expect(driver.inTransaction()).rejects.toThrow(/injected/);
    driver.inTransactionFault(true);
    expect(await driver.inTransaction()).toBe(true);
    expect(await driver.inTransaction()).toBe(true);
    driver.clearFaults();
    expect(await driver.inTransaction()).toBe(false);

    driver.answer('PRAGMA synchronous', { synchronous: 2 });
    expect(await driver.get('PRAGMA synchronous')).toEqual({ synchronous: 2 });

    await driver.close();
    expect(driver.closed).toBe(true);
    expect(driver.calls).toEqual([
      'CREATE TABLE t (n INTEGER)',
      'BEGIN IMMEDIATE',
      'inTransaction',
      'INSERT INTO t VALUES (1)',
      'SELECT count(*) AS n FROM t',
      'COMMIT',
      'inTransaction',
      'COMMIT',
      'inTransaction',
      'inTransaction',
      'inTransaction',
      'inTransaction',
      'inTransaction',
      'PRAGMA synchronous',
      'close',
    ]);
  });

  it('wraps every driver a factory opens and can fail the next opens', async () => {
    const file = tmp.file('ff.db');
    const factory = createFaultFactory(() => openNodeDriver(file));

    factory.failOpens(1);
    await expect(factory.open()).rejects.toThrow(/injected/);
    const first = await factory.open();
    const second = await factory.open();
    expect(factory.drivers).toEqual([first, second]);
    first.failOn('SELECT');
    await expect(first.get('SELECT 1')).rejects.toThrow(/injected/);
    expect(await second.get('SELECT 1 AS one')).toEqual({ one: 1 });
    await first.close();
    await second.close();
  });
});
