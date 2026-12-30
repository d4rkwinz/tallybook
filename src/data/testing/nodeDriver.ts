import { DatabaseSync } from 'node:sqlite';

import type { RunResult, SqlDriver, SqlRow, SqlValue } from '../sqlite/driver';

// A test driver on node:sqlite that behaves like expo-sqlite where it matters:
// foreign keys start off, there is no busy timeout (written out although it is
// the default), and every call yields to the event loop first, so jobs that are
// not queued really interleave.

const yieldTurn = () => new Promise<void>((resolve) => setImmediate(resolve));

export function openNodeDatabase(file: string): DatabaseSync {
  return new DatabaseSync(file, { enableForeignKeyConstraints: false, timeout: 0 });
}

function plainRow<Row extends SqlRow>(row: unknown): Row {
  return { ...(row as Row) };
}

/** A driver over an open node:sqlite handle; `onClose` decides what closing means. */
export function driverOnHandle(db: DatabaseSync, onClose: () => void): SqlDriver {
  let closed = false;
  const usable = async () => {
    await yieldTurn();
    if (closed) throw new Error('database is closed');
  };
  return {
    async exec(sql) {
      await usable();
      db.exec(sql);
    },
    async run(sql, params: readonly SqlValue[] = []): Promise<RunResult> {
      await usable();
      const result = db.prepare(sql).run(...params);
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    async get<Row extends SqlRow>(sql: string, params: readonly SqlValue[] = []) {
      await usable();
      const row = db.prepare(sql).get(...params);
      return row === undefined ? null : plainRow<Row>(row);
    },
    async all<Row extends SqlRow>(sql: string, params: readonly SqlValue[] = []) {
      await usable();
      return db.prepare(sql).all(...params).map((row) => plainRow<Row>(row));
    },
    async inTransaction() {
      await usable();
      return db.isTransaction;
    },
    async close() {
      await yieldTurn();
      if (closed) return;
      closed = true;
      onClose();
    },
  };
}

export async function openNodeDriver(file: string): Promise<SqlDriver> {
  await yieldTurn();
  const db = openNodeDatabase(file);
  return driverOnHandle(db, () => db.close());
}
