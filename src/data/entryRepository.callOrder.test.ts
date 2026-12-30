import { createHash } from 'node:crypto';

import { parseLocalMonth, type LocalDate, type LocalMonth } from '../shared/rules/localDate';
import { createDatabaseOpener, type DatabaseOpener } from './openDatabase';
import { openNodeDriver } from './testing/nodeDriver';
import { FIXED_COMMAND } from './testing/storageSuite';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;
let opener: DatabaseOpener;

beforeEach(async () => {
  tmp = makeTempDir();
  let ids = 0;
  opener = createDatabaseOpener(() => openNodeDriver(tmp.file('call-order.db')), {
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => `entry-${(ids += 1)}`,
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
      now: () => 0,
    },
  });
  expect(await opener.settled()).toEqual({ status: 'ready' });
});

afterEach(async () => {
  await opener.close();
  tmp.remove();
});

const may = (): LocalMonth => {
  const parsed = parseLocalMonth('2027-05');
  if (!parsed.ok) throw new Error('bad month');
  return parsed.value;
};

it('a resolve or month read sent directly after a create runs after it', async () => {
  const { repository } = opener;

  const created = repository.createEntry({ ...FIXED_COMMAND, operationId: 'op-first' });
  const resolved = repository.resolveOperation('op-first');
  const refused = repository.createEntry({ ...FIXED_COMMAND, amount: 0, operationId: 'op-refused' });
  const resolvedRefused = repository.resolveOperation('op-refused');
  const second = repository.createEntry({ ...FIXED_COMMAND, operationId: 'op-second', description: 'Bánh mì' });
  const listed = repository.listMonth(may());

  const [createdResult, resolvedResult, refusedResult, resolvedRefusedResult, secondResult, listedResult] =
    await Promise.all([created, resolved, refused, resolvedRefused, second, listed]);

  expect(createdResult).toMatchObject({ status: 'committed', replayed: false });
  expect(resolvedResult).toMatchObject({ status: 'committed', entry: { id: 'entry-1' } });
  expect(refusedResult).toEqual({ status: 'not-committed', reason: 'zero' });
  expect(resolvedRefusedResult).toEqual({ status: 'not-committed' });
  expect(secondResult).toMatchObject({ status: 'committed', entry: { id: 'entry-2' } });
  expect(listedResult.ok && listedResult.entries.map((e) => e.id)).toEqual(['entry-2', 'entry-1']);
});
