import { localToday } from '../platform/clock';
import { deviceTimeZone } from '../platform/locale';
import { newOperationId } from '../platform/operationId';
import { sha256Hex } from '../platform/sha256';
import { createDatabaseOpener, type DatabaseOpener } from './openDatabase';
import { openExpoDriver } from './sqlite/expoDriver';

// The app's composition point for storage: one opener on the ledger database
// per JavaScript context, built with the device's sources. It lives on
// globalThis so that evaluating this module again (a reload) finds the opener,
// and its connection, that exists.

export const LEDGER_DATABASE_NAME = 'tallybook.db';

declare global {
  var __tallybookLedgerDatabase: DatabaseOpener | undefined;
}

/** The one opener on the ledger database; created on the first call. */
export function ledgerDatabase(): DatabaseOpener {
  globalThis.__tallybookLedgerDatabase ??= createDatabaseOpener(() => openExpoDriver(LEDGER_DATABASE_NAME), {
    entries: {
      // Today is read in the device zone at each save, never fixed at start.
      clock: () => localToday(new Date(), deviceTimeZone()),
      newId: newOperationId,
      hash: sha256Hex,
    },
  });
  return globalThis.__tallybookLedgerDatabase;
}
