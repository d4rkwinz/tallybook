import { createDatabaseOpener, type DatabaseOpener } from './openDatabase';
import { openExpoDriver } from './sqlite/expoDriver';

// The app's composition point for storage: one opener on the ledger database
// per JavaScript context. It lives on globalThis so that evaluating this
// module again (a reload) finds the opener, and its connection, that exists.

export const LEDGER_DATABASE_NAME = 'tallybook.db';

declare global {
  var __tallybookLedgerDatabase: DatabaseOpener | undefined;
}

/** The one opener on the ledger database; created on the first call. */
export function ledgerDatabase(): DatabaseOpener {
  globalThis.__tallybookLedgerDatabase ??= createDatabaseOpener(() => openExpoDriver(LEDGER_DATABASE_NAME));
  return globalThis.__tallybookLedgerDatabase;
}
