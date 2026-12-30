import { ledgerDatabase } from '../data/ledgerDatabase';
import type { EntryPort } from '../features/entry/ports';
import type { LedgerPort } from '../features/ledger/ports';

// The composition root's only storage import. Assigning the real opener to the
// features' port types is the type check that the opener fits what the Ledger
// reads and what the Add form writes.

export function ledgerStorage(): LedgerPort & EntryPort {
  const port: LedgerPort & EntryPort = ledgerDatabase();
  return port;
}
