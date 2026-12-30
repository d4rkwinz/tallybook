import type { DatabaseSync } from 'node:sqlite';

import type { SqlDriver } from '../sqlite/driver';
import { driverOnHandle, openNodeDatabase } from './nodeDriver';

// Like expo-sqlite, opening a name that is still open returns the same native
// handle, and the handle is closed only when its last reference closes. A test
// that "reopens" without closing first therefore gets the old connection back,
// with whatever transaction it still holds.

type Entry = { db: DatabaseSync; refs: number };

export type CachedFactory = {
  open(file: string): Promise<SqlDriver>;
  /** True while some reference to the file's handle is still open. */
  isOpen(file: string): boolean;
  /** How many native handles were opened for the file so far. */
  opens(file: string): number;
};

export function createCachedFactory(): CachedFactory {
  const handles = new Map<string, Entry>();
  const openCounts = new Map<string, number>();

  return {
    async open(file) {
      await new Promise<void>((resolve) => setImmediate(resolve));
      let entry = handles.get(file);
      if (!entry) {
        entry = { db: openNodeDatabase(file), refs: 0 };
        handles.set(file, entry);
        openCounts.set(file, (openCounts.get(file) ?? 0) + 1);
      }
      const shared = entry;
      shared.refs += 1;
      return driverOnHandle(shared.db, () => {
        shared.refs -= 1;
        if (shared.refs === 0) {
          shared.db.close();
          handles.delete(file);
        }
      });
    },
    isOpen: (file) => handles.has(file),
    opens: (file) => openCounts.get(file) ?? 0,
  };
}
