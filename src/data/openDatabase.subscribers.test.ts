import { createHash, randomUUID } from 'node:crypto';

import type { LocalDate } from '../shared/rules/localDate';
import { createDatabaseOpener, type OpenerState } from './openDatabase';
import { createCachedFactory } from './testing/cachedFactory';
import { createFaultFactory } from './testing/faultDriver';
import { FIXED_COMMAND } from './testing/storageSuite';
import { makeTempDir, type TempDir } from './testing/tempDir';

let tmp: TempDir;
let consoleError: jest.SpyInstance;

beforeEach(() => {
  tmp = makeTempDir();
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  consoleError.mockRestore();
  tmp.remove();
});

function faultOpener(name: string) {
  const file = tmp.file(name);
  const cached = createCachedFactory();
  const factory = createFaultFactory(() => cached.open(file));
  const opener = createDatabaseOpener(factory.open, {
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => randomUUID(),
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
    },
  });
  return { factory, opener };
}

function subscribers(opener: ReturnType<typeof faultOpener>['opener'], throwOn: (state: OpenerState) => boolean) {
  const subscriberError = new Error('subscriber failed');
  const before: string[] = [];
  const after: string[] = [];
  opener.subscribe((state) => before.push(state.status));
  opener.subscribe((state) => {
    if (throwOn(state)) throw subscriberError;
  });
  opener.subscribe((state) => after.push(state.status));
  return { subscriberError, before, after };
}

it('a subscriber that throws changes neither the result of a save nor the state of the opener', async () => {
  const { factory, opener } = faultOpener('subscriber-broken.db');
  await opener.settled();
  const { subscriberError, after } = subscribers(opener, () => true);

  // COMMIT resolves, then inTransaction still reports an open transaction: the save is unknown and the connection broken.
  factory.drivers[0]?.inTransactionFault(true, 2);
  const operationId = randomUUID();
  await expect(opener.repository.createEntry({ operationId, ...FIXED_COMMAND })).resolves.toEqual({ status: 'unknown' });

  expect(await opener.settled()).toEqual({ status: 'ready' });
  expect(after).toEqual(['opening', 'ready']);
  expect(factory.drivers).toHaveLength(2);
  expect(factory.drivers[0]?.closed).toBe(true);
  expect(await opener.repository.resolveOperation(operationId)).toMatchObject({ status: 'committed' });
  expect(consoleError).toHaveBeenCalledWith(expect.any(String), subscriberError);
  await opener.close();
});

it('a subscriber that throws on ready keeps the connection, and the other subscribers are still called', async () => {
  const { factory, opener } = faultOpener('subscriber-ready.db');
  const { subscriberError, before, after } = subscribers(opener, (state) => state.status === 'ready');

  expect(await opener.settled()).toEqual({ status: 'ready' });
  expect(before).toEqual(['ready']);
  expect(after).toEqual(['ready']);
  expect(factory.drivers).toHaveLength(1);
  expect(factory.drivers[0]?.closed).toBe(false);
  await expect(opener.repository.createEntry({ operationId: randomUUID(), ...FIXED_COMMAND })).resolves.toMatchObject({
    status: 'committed',
  });
  expect(consoleError).toHaveBeenCalledWith(expect.any(String), subscriberError);
  await opener.close();
});

it('a retry after close from failed stays closed and opens nothing', async () => {
  const { factory, opener } = faultOpener('closed-retry.db');
  factory.failOpens(1);
  expect(await opener.settled()).toMatchObject({ status: 'failed' });

  const closing = opener.close();
  const retrying = opener.retry();
  await Promise.all([closing, retrying]);

  expect(await opener.settled()).toEqual({ status: 'closed' });
  expect(factory.drivers).toHaveLength(0);
});
