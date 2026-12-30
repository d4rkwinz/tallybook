import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

import type { LocalDate } from '../../shared/rules/localDate';
import type { SaveResult } from '../entryRepository';
import { createDatabaseOpener } from '../openDatabase';
import { createCachedFactory } from '../testing/cachedFactory';
import { createFaultFactory, type FaultDriver, type FaultFactory } from '../testing/faultDriver';
import { FIXED_COMMAND } from '../testing/storageSuite';
import { makeTempDir, type TempDir } from '../testing/tempDir';

const SEED = 20271230;
const RUNS = 200;
const STEPS = 12;
const OPERATIONS = 3;

let tmp: TempDir;

beforeEach(() => {
  tmp = makeTempDir();
});

afterEach(() => {
  tmp.remove();
});

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type FaultPick = (driver: FaultDriver, factory: FaultFactory) => void;

const FAULTS: readonly FaultPick[] = [
  (d) => d.failOn('BEGIN', 'noop', 1),
  (d) => d.failOn('COMMIT', 'noop', 1),
  (d) => d.failOn('ROLLBACK', 'noop', 1),
  (d) => d.failOn('INSERT INTO entry', 'before', 1),
  (d) => d.failOn('INSERT INTO mutation', 'before', 1),
  (d) => d.failOn('COMMIT', 'after', 1),
  (d) => d.failOn('COMMIT', 'before', 1),
  (d) => d.inTransactionFault('throw', 1),
  (_d, factory) => factory.failOpens(1),
  (d) => d.failClose(1),
];

type Tally = {
  violations: string[];
  entries: number;
  receipts: number;
  committedLater: number;
  factories: FaultFactory[];
};

function checkFile(file: string, run: number, answeredCommitted: Set<string>, tally: Tally): void {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const entries = (db.prepare('SELECT id FROM entry').all() as { id: string }[]).map((r) => r.id);
    const receipts = db.prepare('SELECT operationId, resultId FROM mutation').all() as {
      operationId: string;
      resultId: string;
    }[];
    tally.entries += entries.length;
    tally.receipts += receipts.length;
    for (const id of entries) {
      const owners = receipts.filter((r) => r.resultId === id).length;
      if (owners !== 1) tally.violations.push(`run ${run}: entry ${id} has ${owners} receipts`);
    }
    for (const receipt of receipts) {
      if (!entries.includes(receipt.resultId)) {
        tally.violations.push(`run ${run}: receipt ${receipt.operationId} has no entry`);
      }
    }
    for (const operationId of answeredCommitted) {
      if (!receipts.some((r) => r.operationId === operationId)) {
        tally.violations.push(`run ${run}: ${operationId} was answered committed without a receipt`);
      }
    }
  } finally {
    db.close();
  }
}

async function oneRun(run: number, random: () => number, tally: Tally): Promise<void> {
  const file = tmp.file(`silent-${run}.db`);
  const cached = createCachedFactory();
  const factory = createFaultFactory(() => cached.open(file));
  tally.factories.push(factory);
  let ids = 0;
  const opener = createDatabaseOpener(factory.open, {
    entries: {
      clock: () => '2027-05-31' as LocalDate,
      newId: () => `entry-${run}-${(ids += 1)}`,
      hash: async (text) => createHash('sha256').update(text, 'utf8').digest('hex'),
      now: () => 0,
    },
  });
  await opener.settled();
  const answeredFailed = new Set<string>();
  const answeredCommitted = new Set<string>();

  for (let step = 0; step < STEPS; step += 1) {
    if (opener.getState().status === 'failed') await opener.retry();
    const driver = factory.drivers.at(-1);
    const pick = FAULTS[Math.floor(random() * FAULTS.length)];
    const extraReceiptFault = random() < 0.5;
    if (driver && !driver.closed) {
      pick?.(driver, factory);
      if (extraReceiptFault) driver.failOn('INSERT INTO mutation', 'before', 1);
    }
    const k = Math.floor(random() * OPERATIONS);
    const operationId = `op-${run}-${k}`;
    const result: SaveResult = await opener.repository.createEntry({
      ...FIXED_COMMAND,
      amount: 1000 * (k + 1),
      operationId,
    });
    if (result.status === 'committed') {
      if (answeredFailed.has(operationId) && !answeredCommitted.has(operationId)) tally.committedLater += 1;
      answeredCommitted.add(operationId);
    } else {
      answeredFailed.add(operationId);
    }
  }
  await opener.close();
  checkFile(file, run, answeredCommitted, tally);
}

function firedCounts(factories: FaultFactory[]) {
  const counts = { silentBegin: 0, silentCommit: 0, silentRollback: 0, throwingInTransaction: 0, failedOpen: 0, failedClose: 0 };
  for (const factory of factories) {
    counts.failedOpen += factory.failedOpens;
    for (const fault of factory.drivers.flatMap((d) => d.fired)) {
      if (fault.kind === 'close') counts.failedClose += 1;
      else if (fault.kind === 'inTransaction' && fault.answer === 'throw') counts.throwingInTransaction += 1;
      else if (fault.kind === 'statement' && fault.mode === 'noop') {
        if (fault.match === 'BEGIN') counts.silentBegin += 1;
        if (fault.match === 'COMMIT') counts.silentCommit += 1;
        if (fault.match === 'ROLLBACK') counts.silentRollback += 1;
      }
    }
  }
  return counts;
}

it('a silent BEGIN, COMMIT or ROLLBACK never stores an entry twice or without its receipt', async () => {
  const random = mulberry32(SEED);
  const tally: Tally = { violations: [], entries: 0, receipts: 0, committedLater: 0, factories: [] };

  for (let run = 0; run < RUNS; run += 1) {
    await oneRun(run, random, tally);
  }

  expect(tally.violations).toEqual([]);
  expect(tally.entries).toBeGreaterThanOrEqual(100);
  expect(tally.receipts).toBe(tally.entries);
  expect(tally.committedLater).toBeGreaterThanOrEqual(20);
  const fired = firedCounts(tally.factories);
  expect(fired.silentBegin).toBeGreaterThanOrEqual(20);
  expect(fired.silentCommit).toBeGreaterThanOrEqual(20);
  expect(fired.silentRollback).toBeGreaterThanOrEqual(20);
  expect(fired.throwingInTransaction).toBeGreaterThanOrEqual(5);
  expect(fired.failedOpen).toBeGreaterThanOrEqual(5);
  expect(fired.failedClose).toBeGreaterThanOrEqual(5);
}, 30_000);
