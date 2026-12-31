import { ledgerDatabase } from '../data/ledgerDatabase';
import type { LedgerPort } from '../features/ledger/ports';

// The composition root's only storage import. Assigning the real opener to the
// feature's port type is the type check that the opener fits what the Ledger
// reads.

export function ledgerStorage(): LedgerPort {
  const port: LedgerPort = ledgerDatabase();
  return port;
}
