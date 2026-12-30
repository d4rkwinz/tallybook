import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { checkSchema, migrate } from './migrations';
import { createDatabaseOpener } from './openDatabase';
import { openConnection } from './sqlite/connection';
import type { SqlDriver } from './sqlite/driver';
import { createCachedFactory } from './testing/cachedFactory';
import { createFaultFactory, type FaultDriver } from './testing/faultDriver';
import { openNodeDriver } from './testing/nodeDriver';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

async function connect(file: string): Promise<FaultDriver> {
  const factory = createFaultFactory(() => openNodeDriver(file));
  await openConnection(factory.open);
  return factory.drivers[0];
}

const tables = async (driver: SqlDriver) =>
  (await driver.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")).map(
    (row) => row.name,
  );

const userVersion = async (driver: SqlDriver) => (await driver.get<{ user_version: number }>('PRAGMA user_version'))?.user_version;

function makeFile(file: string, sql: string): void {
  const db = new DatabaseSync(file);
  db.exec(sql);
  db.close();
}

describe('migration 1', () => {
  it('an interrupted migration leaves version 0 and runs again', async () => {
    const file = tmp.file('ledger.db');
    const driver = await connect(file);
    expect(await checkSchema(driver)).toEqual({ kind: 'new' });

    // A statement after the DDL fails: the whole migration is rolled back.
    for (const step of ['PRAGMA user_version = 1', 'PRAGMA quick_check', 'PRAGMA foreign_key_check']) {
      driver.failOn(step, 'before', 1);
      const result = await migrate(driver);
      expect(result.status).toBe('not-committed');
      expect(await userVersion(driver)).toBe(0);
      expect(await tables(driver)).toEqual([]);
      expect(await checkSchema(driver)).toEqual({ kind: 'new' });
    }

    // The next run migrates.
    expect(await migrate(driver)).toEqual({ status: 'committed', value: undefined, broken: false });
    expect(await userVersion(driver)).toBe(1);
    expect(await checkSchema(driver)).toEqual({ kind: 'ready' });

    // The DDL, the version, and both checks ran inside the one transaction.
    const calls = driver.calls;
    const begin = calls.lastIndexOf('BEGIN IMMEDIATE');
    const commit = calls.lastIndexOf('COMMIT');
    for (const statement of ['CREATE TABLE entry', 'CREATE INDEX entry_month_order', 'CREATE TABLE mutation']) {
      const at = calls.findLastIndex((call) => call.startsWith(statement));
      expect(at).toBeGreaterThan(begin);
      expect(at).toBeLessThan(commit);
    }
    for (const statement of ['PRAGMA user_version = 1', 'PRAGMA quick_check', 'PRAGMA foreign_key_check']) {
      expect(calls.lastIndexOf(statement)).toBeGreaterThan(begin);
      expect(calls.lastIndexOf(statement)).toBeLessThan(commit);
    }

    // Migrating a migrated database writes nothing.
    expect((await migrate(driver)).status).toBe('not-committed');
    expect(await userVersion(driver)).toBe(1);
    await driver.close();

    // COMMIT and ROLLBACK of the migration both throw, through the opener on a
    // factory that returns the same handle for a name that is still open.
    const cachedFile = tmp.file('cached.db');
    const cached = createCachedFactory();
    const factory = createFaultFactory(() => cached.open(cachedFile));
    factory.onOpen((d, index) => {
      if (index === 0) {
        d.failOn('COMMIT');
        d.failOn('ROLLBACK');
      }
    });
    const opener = createDatabaseOpener(factory.open);
    await opener.settled();
    expect(opener.getState().status).toBe('failed');
    expect(factory.drivers[0].closed).toBe(true);
    expect(cached.isOpen(cachedFile)).toBe(false);
    const onDisk = new DatabaseSync(cachedFile, { readOnly: true });
    expect(onDisk.prepare('PRAGMA user_version').get()).toEqual({ user_version: 0 });
    expect(onDisk.prepare("SELECT count(*) AS n FROM sqlite_master WHERE type = 'table'").get()).toEqual({ n: 0 });
    onDisk.close();

    await opener.retry();
    expect(factory.drivers).toHaveLength(2);
    expect(factory.drivers[1].calls).toContain('PRAGMA user_version = 1');
    expect(opener.getState().status).toBe('ready');
    expect(await opener.read(userVersion)).toBe(1);
    await opener.close();
  });

  it('refuses unknown schema versions without writing', async () => {
    const cases: [string, string, Awaited<ReturnType<typeof checkSchema>>['kind']][] = [
      ['v2.db', 'CREATE TABLE entry (id TEXT); PRAGMA user_version = 2', 'too-new'],
      ['minus1.db', 'PRAGMA user_version = -1', 'failed'],
      ['v0-table.db', 'CREATE TABLE other (id TEXT)', 'failed'],
      ['v1-no-mutation.db', 'CREATE TABLE entry (id TEXT); PRAGMA user_version = 1', 'failed'],
    ];
    for (const [name, sql, kind] of cases) {
      const file = tmp.file(name);
      makeFile(file, sql);
      const before = readFileSync(file);

      const driver = await connect(file);
      const state = await checkSchema(driver);
      expect(state.kind).toBe(kind);
      if (state.kind === 'too-new') expect(state.version).toBe(2);
      await driver.close();

      // The same through the opener, which closes the connection itself.
      const factory = createFaultFactory(() => openNodeDriver(file));
      const opener = createDatabaseOpener(factory.open);
      await opener.settled();
      expect(opener.getState().status).toBe(kind);
      expect(factory.drivers[0].closed).toBe(true);

      for (const calls of [driver.calls, factory.drivers[0].calls]) {
        expect(calls.filter((call) => /^(BEGIN|CREATE|INSERT|UPDATE|DELETE|DROP|ALTER)\b/.test(call))).toEqual([]);
      }
      expect(readFileSync(file).equals(before)).toBe(true);
    }
  });

  it('checks kind and the integer range only', async () => {
    const file = tmp.file('ledger.db');
    const driver = await connect(file);
    expect((await migrate(driver)).status).toBe('committed');

    expect(await tables(driver)).toEqual(['entry', 'mutation']);
    const mutationColumns = (await driver.all<{ name: string }>('PRAGMA table_info(mutation)')).map((c) => c.name);
    expect(mutationColumns).toEqual(['operationId', 'commandType', 'commandDigest', 'resultId', 'committedAt']);

    const insert = (id: string, seq: number, kind: string, amount: string, category: string) =>
      driver.exec(
        `INSERT INTO entry VALUES ('${id}', ${seq}, '${kind}', ${amount}, 'VND', '${category}', '2027-05-19', '', 0, 1)`,
      );

    await expect(insert('gift', 1, 'gift', '45000', 'food')).rejects.toThrow(/CHECK/);
    await expect(insert('zero', 2, 'expense', '0', 'food')).rejects.toThrow(/CHECK/);
    await expect(insert('too-big', 3, 'expense', '9007199254740992', 'food')).rejects.toThrow(/CHECK/);
    await expect(insert('text', 4, 'expense', "'forty'", 'food')).rejects.toThrow(/cannot store TEXT/);
    await expect(insert('real', 5, 'expense', '45000.5', 'food')).rejects.toThrow();

    // Category codes and the 9,999,999,999 ceiling are rules, not CHECKs.
    await insert('any-code', 6, 'income', '1', 'unknown-code');
    await insert('above-ceiling', 7, 'expense', '10000000000', 'food');
    await insert('top', 8, 'expense', '9007199254740991', 'food');
    expect(await driver.get('SELECT count(*) AS n FROM entry')).toEqual({ n: 3 });
    await driver.close();
  });
});
