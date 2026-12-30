import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { createDatabaseOpener, type DatabaseOpener, type OpenerState } from './openDatabase';
import { createCachedFactory } from './testing/cachedFactory';
import { createFaultFactory } from './testing/faultDriver';
import { makeTempDir, type TempDir } from './testing/tempDir';

// ledgerDatabase() (in ledgerDatabase.ts) opens 'tallybook.db' through the expo driver; here that
// name opens a node:sqlite file in the test's directory instead, and the
// device's ID, hash and zone come from Node.
const mockOpened: string[] = [];
let mockDir = '';
jest.mock('./sqlite/expoDriver', () => ({
  openExpoDriver: async (name: string) => {
    mockOpened.push(name);
    const { openNodeDriver } = jest.requireActual('./testing/nodeDriver');
    return openNodeDriver(jest.requireActual('node:path').join(mockDir, name));
  },
}));
jest.mock('../platform/operationId', () => ({ newOperationId: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('../platform/sha256', () => ({
  sha256Hex: async (text: string) => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex'),
}));
jest.mock('../platform/locale', () => ({ deviceTimeZone: () => 'Asia/Ho_Chi_Minh' }));

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function track(opener: DatabaseOpener): OpenerState['status'][] {
  const seen: OpenerState['status'][] = [opener.getState().status];
  opener.subscribe((state) => seen.push(state.status));
  return seen;
}

const userVersion = (opener: DatabaseOpener) =>
  opener.read(async (d) => (await d.get<{ user_version: number }>('PRAGMA user_version'))?.user_version);

it('moves through its states, closes before failed or too-new, and retries once from failed', async () => {
  const file = tmp.file('ledger.db');
  const cached = createCachedFactory();
  const factory = createFaultFactory(() => cached.open(file));

  // The first open fails during migration; the retry succeeds.
  const closedWhenOpened: boolean[] = [];
  factory.onOpen((driver, index) => {
    // A new native handle means the old one was closed, not reused.
    closedWhenOpened.push(factory.drivers.slice(0, index).every((d) => d.closed) && cached.opens(file) === index + 1);
    if (index === 0) driver.failOn('CREATE TABLE entry');
  });
  const opener = createDatabaseOpener(factory.open);
  const states = track(opener);
  let closedAtFailed: boolean | undefined;
  opener.subscribe((state) => {
    if (state.status === 'failed') closedAtFailed = factory.drivers[0].closed && !cached.isOpen(file);
  });
  expect(opener.getState().status).toBe('opening');

  // retry does nothing while opening.
  await opener.retry();
  expect(opener.getState().status).toBe('failed');
  expect(closedAtFailed).toBe(true);
  expect(factory.drivers).toHaveLength(1);

  await opener.retry();
  expect(states).toEqual(['opening', 'failed', 'opening', 'ready']);
  expect(factory.drivers).toHaveLength(2);
  expect(factory.drivers[0].calls.at(-1)).toBe('close');
  expect(cached.opens(file)).toBe(2);
  expect(closedWhenOpened).toEqual([true, true]);
  expect(await userVersion(opener)).toBe(1);

  // retry does nothing in ready.
  await opener.retry();
  expect(factory.drivers).toHaveLength(2);
  expect(opener.getState().status).toBe('ready');
  await opener.close();
  expect(cached.isOpen(file)).toBe(false);

  // Two retries in a row from failed open once.
  const twice = createFaultFactory(() => cached.open(tmp.file('twice.db')));
  twice.failOpens(1);
  const second = createDatabaseOpener(twice.open);
  await second.settled();
  expect(second.getState().status).toBe('failed');
  const first = second.retry();
  const again = second.retry();
  await Promise.all([first, again]);
  expect(twice.drivers).toHaveLength(1);
  expect(second.getState().status).toBe('ready');
  await second.close();

  // Version 2 is too new; the connection is closed first and retry does nothing.
  const newer = tmp.file('newer.db');
  const db = new DatabaseSync(newer);
  db.exec('CREATE TABLE entry (id TEXT); CREATE TABLE mutation (id TEXT); PRAGMA user_version = 2');
  db.close();
  const newerFactory = createFaultFactory(() => cached.open(newer));
  const refused = createDatabaseOpener(newerFactory.open);
  let closedAtTooNew: boolean | undefined;
  refused.subscribe((state) => {
    if (state.status === 'too-new') closedAtTooNew = newerFactory.drivers[0].closed && !cached.isOpen(newer);
  });
  await refused.settled();
  expect(refused.getState()).toEqual({ status: 'too-new', version: 2 });
  expect(closedAtTooNew).toBe(true);
  await refused.retry();
  expect(newerFactory.drivers).toHaveLength(1);
  expect(refused.getState().status).toBe('too-new');

  // A file that is not a SQLite database: failed, unchanged, and nothing created next to it.
  const dir = tmp.file('notes');
  mkdirSync(dir);
  const notes = `${dir}/ledger.db`;
  const text = Buffer.from('Fictional notes, not a database. '.repeat(20));
  writeFileSync(notes, text);
  const notesFactory = createFaultFactory(() => cached.open(notes));
  const broken = createDatabaseOpener(notesFactory.open);
  await broken.settled();
  expect(broken.getState().status).toBe('failed');
  expect(notesFactory.drivers[0].closed).toBe(true);
  expect(readFileSync(notes).equals(text)).toBe(true);
  expect(readdirSync(dir)).toEqual(['ledger.db']);
  await expect(broken.read(async () => 1)).rejects.toThrow(/not ready/);
  const write = await broken.write(async () => 1);
  expect(write.status).toBe('not-committed');
});

it('opens a missing or empty file as new and keeps a version 1 database', async () => {
  const cached = createCachedFactory();

  const missing = tmp.file('missing.db');
  const fromMissing = createDatabaseOpener(() => cached.open(missing));
  await fromMissing.settled();
  expect(fromMissing.getState().status).toBe('ready');
  expect(await userVersion(fromMissing)).toBe(1);
  await fromMissing.close();

  const empty = tmp.file('empty.db');
  writeFileSync(empty, '');
  const fromEmpty = createDatabaseOpener(() => cached.open(empty));
  await fromEmpty.settled();
  expect(fromEmpty.getState().status).toBe('ready');
  expect(await userVersion(fromEmpty)).toBe(1);
  const saved = await fromEmpty.write((d) =>
    d.run(
      "INSERT INTO entry VALUES ('e-1', 1, 'expense', 45000, 'VND', 'food', '2027-05-19', 'Cà phê', 0, 1)",
    ),
  );
  expect(saved.status).toBe('committed');
  await fromEmpty.close();

  const factory = createFaultFactory(() => cached.open(empty));
  const kept = createDatabaseOpener(factory.open);
  await kept.settled();
  expect(kept.getState().status).toBe('ready');
  expect(await kept.read((d) => d.all('SELECT id, amount, description FROM entry'))).toEqual([
    { id: 'e-1', amount: 45000, description: 'Cà phê' },
  ]);
  expect(factory.drivers[0].calls.filter((call) => /^(BEGIN|CREATE)/.test(call))).toEqual([]);
  await kept.close();
  expect(kept.getState().status).toBe('closed');
});

it('ledgerDatabase returns one opener per JavaScript context', async () => {
  mockDir = tmp.path;
  mockOpened.length = 0;
  const key = '__tallybookLedgerDatabase';
  delete (globalThis as Record<string, unknown>)[key];

  // The module is evaluated twice, as a reload would do, in one JavaScript context.
  let first: DatabaseOpener | undefined;
  let second: DatabaseOpener | undefined;
  jest.isolateModules(() => {
    const module: typeof import('./ledgerDatabase') = require('./ledgerDatabase');
    first = module.ledgerDatabase();
    expect(module.ledgerDatabase()).toBe(first);
  });
  jest.isolateModules(() => {
    const module: typeof import('./ledgerDatabase') = require('./ledgerDatabase');
    second = module.ledgerDatabase();
  });
  if (!first || !second) throw new Error('no opener');
  expect(second).toBe(first);
  expect((globalThis as Record<string, unknown>)[key]).toBe(first);

  // Two overlapping saves through the two references run one after another.
  const save = (opener: DatabaseOpener, amount: number) =>
    opener.repository.createEntry({
      operationId: randomUUID(),
      kind: 'expense',
      amount,
      categoryCode: 'food',
      localDate: '2026-05-19',
      description: 'Cà phê',
    });
  const [a, b] = await Promise.all([save(first, 45000), save(second, 46000)]);
  expect(a).toMatchObject({ status: 'committed', replayed: false, entry: { amount: 45000, seq: 1 } });
  expect(b).toMatchObject({ status: 'committed', replayed: false, entry: { amount: 46000, seq: 2 } });
  expect(mockOpened).toEqual(['tallybook.db']);
  expect(await first.read((d) => d.all('SELECT amount, seq FROM entry ORDER BY seq'))).toEqual([
    { amount: 45000, seq: 1 },
    { amount: 46000, seq: 2 },
  ]);

  await first.close();
  delete (globalThis as Record<string, unknown>)[key];
}, 30_000);
