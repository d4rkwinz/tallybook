import type { SqlDriver } from './sqlite/driver';
import { writeJob, type WriteHooks, type WriteResult } from './sqlite/runner';

// The schema version lives in PRAGMA user_version. checkSchema only reads;
// migrate runs migration 1 in one write job, so an interrupted migration
// leaves version 0 and no table, and the next open runs it again.

export const SCHEMA_VERSION = 1;

export const MIGRATION_1: readonly string[] = [
  `CREATE TABLE entry (
  id TEXT PRIMARY KEY NOT NULL,
  seq INTEGER NOT NULL UNIQUE CHECK (typeof(seq) = 'integer' AND seq >= 1),
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  amount INTEGER NOT NULL CHECK (typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991),
  currency TEXT NOT NULL,
  categoryCode TEXT NOT NULL,
  localDate TEXT NOT NULL CHECK (localDate GLOB '[0-9][0-9][0-9][0-9]-[0-1][0-9]-[0-3][0-9]' AND date(localDate) IS localDate AND localDate >= '0001'),
  description TEXT NOT NULL,
  createdAt INTEGER NOT NULL,
  revision INTEGER NOT NULL CHECK (typeof(revision) = 'integer' AND revision >= 1)
) STRICT`,
  'CREATE INDEX entry_month_order ON entry (localDate DESC, seq DESC)',
  `CREATE TABLE mutation (
  operationId TEXT PRIMARY KEY NOT NULL,
  commandType TEXT NOT NULL,
  commandDigest TEXT NOT NULL,
  resultId TEXT NOT NULL,
  committedAt INTEGER NOT NULL
) STRICT`,
  `PRAGMA user_version = ${SCHEMA_VERSION}`,
];

const REQUIRED_TABLES = ['entry', 'mutation'] as const;

export type SchemaState =
  | { kind: 'new' }
  | { kind: 'ready' }
  | { kind: 'too-new'; version: number }
  | { kind: 'failed'; reason: string };

export class MigrationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MigrationError';
  }
}

async function readVersion(driver: SqlDriver): Promise<unknown> {
  return (await driver.get('PRAGMA user_version'))?.user_version;
}

async function readTables(driver: SqlDriver): Promise<string[]> {
  const rows = await driver.all<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'",
  );
  return rows.map((row) => row.name);
}

export const OLD_VERSION_1 = 'version 1 made before the date check';

async function hasDateCheck(driver: SqlDriver): Promise<boolean> {
  const row = await driver.get<{ found: unknown }>(
    "SELECT instr(sql, 'date(localDate)') > 0 AS found FROM sqlite_master WHERE type = 'table' AND name = 'entry'",
  );
  return row?.found === 1;
}

/** Reads the version and the table list; writes nothing. */
export async function checkSchema(driver: SqlDriver): Promise<SchemaState> {
  const version = await readVersion(driver);
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return { kind: 'failed', reason: `user_version reads ${String(version)}` };
  }
  const tables = await readTables(driver);
  if (version > SCHEMA_VERSION) return { kind: 'too-new', version };
  if (version === 0) {
    return tables.length === 0 ? { kind: 'new' } : { kind: 'failed', reason: 'version 0 with tables' };
  }
  if (version === SCHEMA_VERSION) {
    const missing = REQUIRED_TABLES.filter((name) => !tables.includes(name));
    if (missing.length > 0) return { kind: 'failed', reason: `version 1 without ${missing.join(', ')}` };
    return (await hasDateCheck(driver)) ? { kind: 'ready' } : { kind: 'failed', reason: OLD_VERSION_1 };
  }
  return { kind: 'failed', reason: `user_version ${version}` };
}

const REQUIRED_INDEXES = ['entry_month_order'] as const;

async function readBack(driver: SqlDriver): Promise<void> {
  const version = await readVersion(driver);
  if (version !== SCHEMA_VERSION) {
    throw new MigrationError(`user_version reads ${String(version)} after migration 1`);
  }
  const tables = await readTables(driver);
  const indexes = (
    await driver.all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index'")
  ).map((row) => row.name);
  const missing = [
    ...REQUIRED_TABLES.filter((name) => !tables.includes(name)),
    ...REQUIRED_INDEXES.filter((name) => !indexes.includes(name)),
  ];
  if (missing.length > 0) {
    throw new MigrationError(`migration 1 did not create ${missing.join(', ')}`);
  }
}

/** Migration 1 and its checks in one write job, on a database checkSchema found new. */
export async function migrate(driver: SqlDriver, hooks?: WriteHooks): Promise<WriteResult<void>> {
  return writeJob(
    driver,
    async (d) => {
      // Read again under the write lock: another connection may have migrated.
      const version = await readVersion(d);
      const tables = await readTables(d);
      if (version !== 0 || tables.length > 0) {
        throw new MigrationError(`not a new database (version ${String(version)}, ${tables.length} tables)`);
      }
      for (const statement of MIGRATION_1) {
        await d.exec(statement);
      }
      await readBack(d);
      const integrity = await d.all('PRAGMA quick_check');
      if (integrity.length !== 1 || integrity[0]?.quick_check !== 'ok') {
        throw new MigrationError('quick_check did not return ok');
      }
      const orphans = await d.all('PRAGMA foreign_key_check');
      if (orphans.length > 0) {
        throw new MigrationError('foreign_key_check found rows');
      }
    },
    hooks,
  );
}
