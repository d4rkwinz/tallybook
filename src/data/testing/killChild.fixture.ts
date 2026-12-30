import { createHash, randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';

import type { LocalDate } from '../../shared/rules/localDate';
import { createDatabaseOpener } from '../openDatabase';
import { openNodeDriver } from './nodeDriver';
import { FIXED_COMMAND } from './storageSuite';

// Run only by src/data/kill.node.test.ts, in a child Jest process with
// --runInBand. It opens the real opener and repository on TALLYBOOK_KILL_FILE
// and kills its own process with SIGKILL at the runner hook TALLYBOOK_KILL_AT:
// before COMMIT of the save, after COMMIT of the save, or before COMMIT of
// migration 1. Before the kill it writes `<file>.reached`, synchronously.

const at = process.env.TALLYBOOK_KILL_AT;
const file = process.env.TALLYBOOK_KILL_FILE;
const operationId = process.env.TALLYBOOK_KILL_OPERATION_ID;

function killHere(): Promise<never> {
  writeFileSync(`${file}.reached`, String(at));
  process.kill(process.pid, 'SIGKILL');
  return new Promise<never>(() => undefined);
}

it('kills its own process at a runner hook', async () => {
  if (!file || !operationId || !['before-commit', 'after-commit', 'migration'].includes(String(at))) {
    throw new Error('run this fixture through src/data/kill.node.test.ts');
  }
  const opener = createDatabaseOpener(() => openNodeDriver(file), {
    migrationHooks: at === 'migration' ? { beforeCommit: killHere } : undefined,
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => randomUUID(),
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    },
  });
  const state = await opener.settled();
  if (state.status !== 'ready') throw new Error(`the opener is ${state.status}`);
  await opener.repository.createEntry(
    { operationId, ...FIXED_COMMAND },
    at === 'before-commit' ? { beforeCommit: killHere } : { afterCommit: killHere },
  );
  throw new Error('the process was not killed');
}, 60_000);
