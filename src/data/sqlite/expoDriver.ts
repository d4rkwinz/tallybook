import { openDatabaseAsync } from 'expo-sqlite';

import type { SqlDriver, SqlRow, SqlValue } from './driver';

// The device adapter: the driver on expo-sqlite's async calls of one
// connection. It uses none of expo-sqlite's transaction helpers and no second
// connection; transactions belong to the runner. expo-sqlite returns the same
// native handle for a name that is still open and counts references on close,
// so this driver closes its reference once and refuses calls afterwards.

export async function openExpoDriver(name: string): Promise<SqlDriver> {
  const db = await openDatabaseAsync(name);
  let closed = false;
  const usable = () => {
    if (closed) throw new Error('database is closed');
  };
  return {
    async exec(sql) {
      usable();
      await db.execAsync(sql);
    },
    async run(sql, params = []) {
      usable();
      const result = await db.runAsync(sql, [...params]);
      return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
    },
    async get<Row extends SqlRow>(sql: string, params: readonly SqlValue[] = []) {
      usable();
      return db.getFirstAsync<Row>(sql, [...params]);
    },
    async all<Row extends SqlRow>(sql: string, params: readonly SqlValue[] = []) {
      usable();
      return db.getAllAsync<Row>(sql, [...params]);
    },
    async inTransaction() {
      usable();
      return db.isInTransactionAsync();
    },
    async close() {
      if (closed) return;
      closed = true;
      await db.closeAsync();
    },
  };
}
