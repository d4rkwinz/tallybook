import { createEntryDigestText } from '../commandDigest';
import type { CreateEntryCommand, EntryRepository, RepositoryDeps, SaveResult } from '../entryRepository';
import { createDatabaseOpener, type DatabaseOpener } from '../openDatabase';
import type { SqlDriver, SqlRow, SqlValue } from '../sqlite/driver';
import type { WriteHooks } from '../sqlite/runner';
import { formatAmountDigits } from '../../shared/rules/formatAmount';
import { parseLocalMonth, type LocalDate, type LocalMonth } from '../../shared/rules/localDate';
import { createFaultFactory, type FaultDriver, type FaultFactory } from './faultDriver';

// The storage cases that run on node:sqlite in Jest and on expo-sqlite on the
// device. A case uses only the repository, the opener's raw jobs and the
// fault driver, never node: or expo imports, and checks with its own
// assertions so that it runs outside Jest too. Each case name equals its Jest
// test name and its device pass line.

export const SUITE_PREFIX = 'storage-suite-';
const SUITE_NAME = /^storage-suite-[A-Za-z0-9._-]+$/;

/** The device-only case names, run by the device entry. */
export const DEVICE_ONLY_CASES = [
  'operation-id-uuid-v4',
  'digest-literal',
  'kill-before-commit',
  'kill-after-commit',
  'kill-inside-migration-1',
  'kill-before-commit-spilled',
] as const;

export const FIXED_COMMAND = {
  kind: 'expense',
  amount: 45000,
  categoryCode: 'food',
  localDate: '2027-05-19',
  description: 'Cà phê',
} as const;

export const FIXED_DIGEST = 'c50431df035eb24d0e1568f5b5c54b59f19ed2f444b7c438d402fda57ea2660b';

/** What a platform gives the suite. */
export type SuiteEnvironment = {
  /** Opens a driver on a suite database name. */
  openDriver(name: string): Promise<SqlDriver>;
  hash(text: string): Promise<string>;
  newId(): string;
};

export class SuiteNameError extends Error {
  constructor(name: string) {
    super(`the storage suite opens only names that start with ${SUITE_PREFIX}: ${name}`);
    this.name = 'SuiteNameError';
  }
}

export class SuiteCheckError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SuiteCheckError';
  }
}

export type SuiteStore = {
  name: string;
  opener: DatabaseOpener;
  repository: EntryRepository;
  /** Every driver the store opened, wrapped for faults; the last one is in use. */
  factory: FaultFactory;
  current(): FaultDriver;
};

/** The suite's opener: refuses a name outside its prefix before it opens anything. */
export function openSuiteDatabase(
  env: SuiteEnvironment,
  name: string,
  deps: Partial<RepositoryDeps> = {},
  options: { migrationHooks?: WriteHooks } = {},
): SuiteStore {
  if (!SUITE_NAME.test(name)) throw new SuiteNameError(name);
  const factory = createFaultFactory(() => env.openDriver(name));
  const opener = createDatabaseOpener(factory.open, {
    entries: { clock: () => SUITE_TODAY, newId: env.newId, hash: env.hash, ...deps },
    migrationHooks: options.migrationHooks,
  });
  return {
    name,
    opener,
    repository: opener.repository,
    factory,
    current: () => {
      const driver = factory.drivers.at(-1);
      if (!driver) throw new SuiteCheckError(`${name} has no driver`);
      return driver;
    },
  };
}

const SUITE_TODAY = '2027-05-31' as LocalDate;

export type CaseContext = {
  env: SuiteEnvironment;
  /** Opens a suite database, a new one unless `name` is given, and waits until it settles. */
  open(deps?: Partial<RepositoryDeps>, name?: string): Promise<SuiteStore>;
};

export type StorageCase = {
  name: string;
  run(ctx: CaseContext): Promise<void>;
};

/** Runs one case with fresh database names and closes every store it opened. */
export async function runStorageCase(storageCase: StorageCase, env: SuiteEnvironment, slug: string): Promise<void> {
  const stores: SuiteStore[] = [];
  let count = 0;
  const ctx: CaseContext = {
    env,
    async open(deps, name) {
      count += 1;
      const store = openSuiteDatabase(env, name ?? `${SUITE_PREFIX}${slug}-${count}.db`, deps);
      stores.push(store);
      const state = await store.opener.settled();
      check(state.status === 'ready', `${store.name} opens ready, not ${state.status}`);
      return store;
    },
  };
  try {
    await storageCase.run(ctx);
  } finally {
    for (const store of stores) await store.opener.close();
  }
}

// ---- assertions -------------------------------------------------------------

function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, inner: unknown) => {
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      const sorted: Record<string, unknown> = {};
      for (const key of Object.keys(inner).sort()) sorted[key] = (inner as Record<string, unknown>)[key];
      return sorted;
    }
    return inner;
  });
}

export function check(condition: boolean, what: string): asserts condition {
  if (!condition) throw new SuiteCheckError(what);
}

export function checkEqual(actual: unknown, expected: unknown, what: string): void {
  const a = canonical(actual);
  const e = canonical(expected);
  if (a !== e) throw new SuiteCheckError(`${what}: expected ${e}, got ${a}`);
}

// ---- helpers ----------------------------------------------------------------

const month = (text: string): LocalMonth => {
  const parsed = parseLocalMonth(text);
  if (!parsed.ok) throw new SuiteCheckError(`bad month ${text}`);
  return parsed.value;
};

function command(operationId: string, change: Partial<CreateEntryCommand> = {}): CreateEntryCommand {
  return { operationId, ...FIXED_COMMAND, ...change };
}

const rows = (store: SuiteStore, sql: string, params: readonly SqlValue[] = []) =>
  store.opener.read((d) => d.all(sql, params));

async function sql(store: SuiteStore, statements: string): Promise<void> {
  const result = await store.opener.write((d) => d.exec(statements));
  check(result.status === 'committed', `raw SQL commits: ${statements}`);
}

async function counts(store: SuiteStore): Promise<{ entries: number; receipts: number }> {
  const [row] = await rows(
    store,
    'SELECT (SELECT count(*) FROM entry) AS entries, (SELECT count(*) FROM mutation) AS receipts',
  );
  return { entries: Number(row?.entries), receipts: Number(row?.receipts) };
}

/** Every stored row, as text, to show that nothing was written. */
async function snapshot(store: SuiteStore): Promise<string> {
  const entries = await rows(store, "SELECT id, seq, kind, quote(amount) AS amount, categoryCode, localDate, description, revision FROM entry ORDER BY id");
  const receipts = await rows(store, 'SELECT * FROM mutation ORDER BY operationId');
  return canonical({ entries, receipts });
}

function committedEntry(result: SaveResult, what: string) {
  check(result.status === 'committed' && result.entry !== null, `${what}: committed with an entry, got ${canonical(result)}`);
  return result.entry;
}

const literalId = (id: string) => {
  check(/^[A-Za-z0-9-]+$/.test(id), `an ID fit for an SQL literal: ${id}`);
  return `'${id}'`;
};

// ---- cases ------------------------------------------------------------------

export const SHARED_CASES: StorageCase[] = [
  {
    name: 'an identical retry returns the stored entry and stores nothing new',
    async run({ env, open }) {
      const store = await open();
      const create = command(env.newId());
      const first = await store.repository.createEntry(create);
      const entry = committedEntry(first, 'first save');
      checkEqual(first, { status: 'committed', replayed: false, entry }, 'first save');
      const second = await store.repository.createEntry(create);
      checkEqual(second, { status: 'committed', replayed: true, entry }, 'identical retry');
      checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'stored rows');
    },
  },
  {
    name: 'the receipt lookup comes before the date check',
    async run({ env, open }) {
      let today = '2027-05-21' as LocalDate;
      const store = await open({ clock: () => today });
      const create = command(env.newId(), { localDate: '2027-05-21' });
      const entry = committedEntry(await store.repository.createEntry(create), 'save on 2027-05-21');
      today = '2027-05-20' as LocalDate;
      checkEqual(await store.repository.createEntry(create), { status: 'committed', replayed: true, entry }, 'retry after the clock went back');
      checkEqual(
        await store.repository.createEntry(command(env.newId(), { localDate: '2027-05-21' })),
        { status: 'not-committed', reason: 'future' },
        'a new save for that date',
      );
      checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'stored rows');
    },
  },
  {
    name: 'a reused operation ID with another payload is refused and writes nothing',
    async run({ env, open }) {
      const store = await open();
      const operationId = env.newId();
      committedEntry(await store.repository.createEntry(command(operationId)), '45,000 VND');
      const before = await snapshot(store);
      checkEqual(
        await store.repository.createEntry(command(operationId, { amount: 46000 })),
        { status: 'not-committed', reason: 'operation-reused' },
        '46,000 VND with the same ID',
      );
      checkEqual(await snapshot(store), before, 'stored rows');
    },
  },
  {
    name: 'invalid commands are refused and write nothing',
    async run({ env, open }) {
      let clockThrows = false;
      const store = await open({
        clock: () => {
          if (clockThrows) throw new Error('clock failed');
          return '2027-05-20' as LocalDate;
        },
      });
      const cases: [Partial<CreateEntryCommand>, string][] = [
        [{ amount: 0 }, 'zero'],
        [{ amount: 10_000_000_000 }, 'too-large'],
        [{ localDate: '2027-05-21' }, 'future'],
        [{ localDate: '2027-02-29' }, 'invalid-date'],
        [{ categoryCode: 'income' }, 'category-kind-mismatch'],
        [{ categoryCode: 'pets' }, 'unknown-category'],
        [{ kind: 'gift' }, 'unknown-kind'],
        [{ description: 'x'.repeat(101) }, 'too-long'],
      ];
      for (const [change, reason] of cases) {
        checkEqual(
          await store.repository.createEntry(command(env.newId(), change)),
          { status: 'not-committed', reason },
          canonical(change),
        );
      }
      clockThrows = true;
      checkEqual(
        await store.repository.createEntry(command(env.newId())),
        { status: 'not-committed', reason: 'device-error' },
        'a clock that throws',
      );
      checkEqual(await counts(store), { entries: 0, receipts: 0 }, 'stored rows');
    },
  },
  {
    name: 'a save that would overflow the month total of its kind is refused',
    async run({ env, open }) {
      const store = await open();
      await sql(
        store,
        "INSERT INTO entry VALUES ('seed-1', 1, 'expense', 9000000000000000, 'VND', 'food', '2027-05-01', '', 0, 1); " +
          "INSERT INTO entry VALUES ('seed-2', 2, 'expense', 7199254740986, 'VND', 'food', '2027-05-02', '', 0, 1);",
      );
      checkEqual(
        await store.repository.createEntry(command(env.newId(), { amount: 6 })),
        { status: 'not-committed', reason: 'overflow' },
        'an expense of 6 VND',
      );
      committedEntry(await store.repository.createEntry(command(env.newId(), { amount: 5 })), 'an expense of 5 VND');
      committedEntry(
        await store.repository.createEntry(command(env.newId(), { kind: 'income', categoryCode: 'income', amount: 900000 })),
        'an income in May',
      );
      checkEqual(await counts(store), { entries: 4, receipts: 2 }, 'stored rows');
    },
  },
  {
    name: 'two overlapping saves store two entries with different IDs and one with the same ID',
    async run({ env, open }) {
      const different = await open();
      const [a, b] = await Promise.all([
        different.repository.createEntry(command(env.newId())),
        different.repository.createEntry(command(env.newId(), { amount: 46000 })),
      ]);
      const entryA = committedEntry(a, 'first save');
      const entryB = committedEntry(b, 'second save');
      check(entryA.id !== entryB.id, 'two entry IDs');
      checkEqual(await counts(different), { entries: 2, receipts: 2 }, 'different IDs');

      const same = await open();
      const create = command(env.newId());
      const [c, d] = await Promise.all([same.repository.createEntry(create), same.repository.createEntry(create)]);
      const entry = committedEntry(c, 'first of two with one ID');
      checkEqual(c, { status: 'committed', replayed: false, entry }, 'first of two with one ID');
      checkEqual(d, { status: 'committed', replayed: true, entry }, 'second of two with one ID');
      checkEqual(await counts(same), { entries: 1, receipts: 1 }, 'one ID');
    },
  },
  {
    name: 'a COMMIT error is unknown until the receipt read settles it',
    async run({ env, open }) {
      const store = await open();
      const kept = command(env.newId());
      store.current().failOn('COMMIT', 'after', 1);
      checkEqual(await store.repository.createEntry(kept), { status: 'unknown' }, 'COMMIT throws after running');
      const resolved = await store.repository.resolveOperation(kept.operationId);
      check(resolved.status === 'committed' && resolved.entry !== null, `resolve after a COMMIT that ran: ${canonical(resolved)}`);
      checkEqual([resolved.entry.amount, resolved.entry.description], [45000, 'Cà phê'], 'the stored entry');

      const lost = command(env.newId(), { amount: 46000 });
      store.current().failOn('COMMIT', 'before', 1);
      checkEqual(await store.repository.createEntry(lost), { status: 'unknown' }, 'COMMIT throws before running');
      checkEqual(await store.repository.resolveOperation(lost.operationId), { status: 'not-committed' }, 'resolve after a COMMIT that did not run');
      checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'stored rows');
    },
  },
  {
    name: 'a failing resolve or replay read stays unknown',
    async run({ env, open }) {
      const store = await open();
      const create = command(env.newId());
      const entry = committedEntry(await store.repository.createEntry(create), 'save');

      store.current().failOn(/FROM mutation WHERE operationId/, 'before', 1);
      checkEqual(await store.repository.resolveOperation(create.operationId), { status: 'unknown' }, 'receipt read throws');
      checkEqual(await store.repository.resolveOperation(create.operationId), { status: 'committed', entry }, 'resolve once the driver works');

      store.current().failOn(/FROM entry WHERE id = \?/, 'before', 1);
      checkEqual(await store.repository.createEntry(create), { status: 'unknown' }, 'entry read throws after the receipt was found');
      store.current().failOn(/FROM entry WHERE id = \?/, 'before', 1);
      checkEqual(await store.repository.resolveOperation(create.operationId), { status: 'unknown' }, 'resolve when the entry read throws');

      store.current().failOn(/FROM entry WHERE localDate/, 'before', 2);
      checkEqual(await store.repository.listMonth(month('2027-05')), { ok: false, reason: 'storage-error' }, 'listMonth when the read throws');
      checkEqual(await store.repository.monthTotals(month('2027-05')), { ok: false, reason: 'storage-error' }, 'monthTotals when the read throws');
      checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'stored rows');
    },
  },
  {
    name: 'a receipt answers committed after its entry changed or was deleted',
    async run({ env, open }) {
      const store = await open();
      const create = command(env.newId());
      const entry = committedEntry(await store.repository.createEntry(create), 'save');
      const id = literalId(entry.id);

      await sql(store, `UPDATE entry SET amount = 50000, revision = 2 WHERE id = ${id}`);
      const changed = { ...entry, amount: 50000, revision: 2 };
      let before = await snapshot(store);
      checkEqual(await store.repository.createEntry(create), { status: 'committed', replayed: true, entry: changed }, 'retry after a change');
      checkEqual(await store.repository.resolveOperation(create.operationId), { status: 'committed', entry: changed }, 'resolve after a change');
      checkEqual(await snapshot(store), before, 'nothing written after a change');

      await sql(
        store,
        `PRAGMA ignore_check_constraints = ON; UPDATE entry SET amount = 9007199254740993 WHERE id = ${id}; PRAGMA ignore_check_constraints = OFF;`,
      );
      before = await snapshot(store);
      const problem = { entry: null, reason: 'stored-value-problem' };
      checkEqual(await store.repository.createEntry(create), { status: 'committed', replayed: true, ...problem }, 'retry after an out-of-range change');
      checkEqual(await store.repository.resolveOperation(create.operationId), { status: 'committed', ...problem }, 'resolve after an out-of-range change');
      checkEqual(await snapshot(store), before, 'nothing written after an out-of-range change');

      await sql(store, `DELETE FROM entry WHERE id = ${id}`);
      before = await snapshot(store);
      const deleted = { entry: null, reason: 'deleted' };
      checkEqual(await store.repository.createEntry(create), { status: 'committed', replayed: true, ...deleted }, 'retry after a delete');
      checkEqual(await store.repository.resolveOperation(create.operationId), { status: 'committed', ...deleted }, 'resolve after a delete');
      checkEqual(await snapshot(store), before, 'nothing written after a delete');
      checkEqual(await counts(store), { entries: 0, receipts: 1 }, 'stored rows');
    },
  },
  {
    name: 'real engine failures give honest results',
    async run({ env, open }) {
      // A deferred foreign key refuses the COMMIT.
      const store = await open();
      await sql(
        store,
        'CREATE TABLE suite_parent (id INTEGER PRIMARY KEY); ' +
          'CREATE TABLE suite_child (parentId INTEGER NOT NULL REFERENCES suite_parent (id) DEFERRABLE INITIALLY DEFERRED); ' +
          "CREATE TRIGGER suite_deferred AFTER INSERT ON entry WHEN NEW.description = 'deferred' BEGIN INSERT INTO suite_child VALUES (42); END;",
      );
      const refused = command(env.newId(), { description: 'deferred' });
      checkEqual(await store.repository.createEntry(refused), { status: 'unknown' }, 'COMMIT refused by a deferred foreign key');
      checkEqual(await store.repository.resolveOperation(refused.operationId), { status: 'not-committed' }, 'resolve after the refused COMMIT');
      committedEntry(await store.repository.createEntry(command(env.newId())), 'the next save');
      checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'stored rows after the foreign key');

      // The database reaches max_page_count.
      const full = await open();
      const [pages] = await rows(full, 'PRAGMA page_count');
      await full.opener.read((d) => d.get(`PRAGMA max_page_count = ${Number(pages?.page_count)}`));
      let refusedAt: CreateEntryCommand | undefined;
      let saved = 0;
      for (let i = 0; i < 500 && !refusedAt; i += 1) {
        const create = command(env.newId(), { description: 'ệ'.repeat(100), amount: 1 });
        const result = await full.repository.createEntry(create);
        if (result.status === 'committed') {
          saved += 1;
        } else {
          checkEqual(result, { status: 'not-committed', reason: 'storage-error' }, 'a save on a full database');
          refusedAt = create;
        }
      }
      check(refusedAt !== undefined, 'the database became full');
      checkEqual(await counts(full), { entries: saved, receipts: saved }, 'entries equal receipts when full');
      await full.opener.read((d) => d.get('PRAGMA max_page_count = 1073741823'));
      committedEntry(await full.repository.createEntry(refusedAt), 'the same ID after the limit is raised');
      checkEqual(await counts(full), { entries: saved + 1, receipts: saved + 1 }, 'stored rows after the limit is raised');
    },
  },
  {
    name: 'a month lists in stable order and totals F1 to 170000 and 900000',
    async run({ env, open }) {
      const times = [100, 100, 100, 50, 10, 10];
      const store = await open({ clock: () => '2027-06-30' as LocalDate, now: () => times.shift() ?? 0 });
      const save = async (localDate: string) =>
        committedEntry(await store.repository.createEntry(command(env.newId(), { localDate })), localDate).id;
      const first = await save('2027-05-20');
      const latest = await save('2027-05-21');
      const second = await save('2027-05-20');
      const third = await save('2027-05-20');
      await save('2027-04-30');
      await save('2027-06-01');
      const listed = await store.repository.listMonth(month('2027-05'));
      check(listed.ok, `listMonth is ok: ${canonical(listed)}`);
      checkEqual(listed.entries.map((e) => e.id), [latest, third, second, first], 'May in stable order');

      const f1 = await open({ clock: () => '2027-06-30' as LocalDate });
      for (const change of [
        { kind: 'income', categoryCode: 'income', amount: 900000, localDate: '2027-05-18', description: '' },
        { amount: 45000, categoryCode: 'food', localDate: '2027-05-19' },
        { amount: 125000, categoryCode: 'household', localDate: '2027-05-20', description: '' },
        { amount: 7000, localDate: '2027-04-30' },
        { amount: 8000, localDate: '2027-06-01' },
      ]) {
        committedEntry(await f1.repository.createEntry(command(env.newId(), change)), canonical(change));
      }
      checkEqual(await f1.repository.monthTotals(month('2027-05')), { ok: true, expense: 170000, income: 900000 }, 'F1 totals');
    },
  },
  {
    name: 'an entry on the last day of a month is listed and totaled',
    async run({ env, open }) {
      const store = await open({ clock: () => '2027-06-30' as LocalDate });
      const save = async (localDate: string, amount: number) =>
        committedEntry(await store.repository.createEntry(command(env.newId(), { localDate, amount })), localDate).id;
      const last = await save('2027-05-31', 31000);
      const first = await save('2027-05-01', 1000);
      await save('2027-06-01', 5000);
      const listed = await store.repository.listMonth(month('2027-05'));
      check(listed.ok, `listMonth is ok: ${canonical(listed)}`);
      checkEqual(listed.entries.map((e) => e.id), [last, first], 'May 31 and May 1 listed');
      checkEqual(await store.repository.monthTotals(month('2027-05')), { ok: true, expense: 32000, income: 0 }, 'May 31 in the totals');
    },
  },
  {
    name: '1234567 and a Vietnamese description read back the same after reopening',
    async run({ env, open }) {
      const store = await open();
      const description = 'Lương tháng 5 🎉';
      committedEntry(
        await store.repository.createEntry(
          command(env.newId(), { kind: 'income', categoryCode: 'income', amount: 1234567, localDate: '2027-05-25', description }),
        ),
        'income',
      );
      await store.opener.close();
      const reopened = await open(undefined, store.name);
      checkEqual(await rows(reopened, 'SELECT typeof(amount) AS type FROM entry'), [{ type: 'integer' }], 'stored type');
      const listed = await reopened.repository.listMonth(month('2027-05'));
      check(listed.ok && listed.entries.length === 1, `one entry listed: ${canonical(listed)}`);
      const [entry] = listed.entries;
      checkEqual([entry?.amount, entry?.description], [1234567, description], 'amount and description');
      checkEqual(formatAmountDigits(entry?.amount ?? 0, 'vi'), '1.234.567', 'Vietnamese digits');
      checkEqual(formatAmountDigits(entry?.amount ?? 0, 'en'), '1,234,567', 'English digits');
    },
  },
  {
    name: 'a stored amount out of range is reported, not shown as a number',
    async run({ env, open }) {
      const store = await open();
      committedEntry(await store.repository.createEntry(command(env.newId())), 'a normal May expense');
      await sql(
        store,
        'PRAGMA ignore_check_constraints = ON; ' +
          "INSERT INTO entry VALUES ('bad-row', 99, 'expense', 9007199254740993, 'VND', 'food', '2027-05-10', '', 0, 1); " +
          'PRAGMA ignore_check_constraints = OFF;',
      );
      const problem = { ok: false, reason: 'stored-value-problem', ids: ['bad-row'] };
      const listed = await store.repository.listMonth(month('2027-05'));
      const totals = await store.repository.monthTotals(month('2027-05'));
      checkEqual(listed, problem, 'listMonth');
      checkEqual(totals, problem, 'monthTotals');
      const before = await snapshot(store);
      checkEqual(
        await store.repository.createEntry(command(env.newId())),
        { status: 'not-committed', reason: 'stored-value-problem', ids: ['bad-row'] },
        'a save of that kind in that month',
      );
      checkEqual(await snapshot(store), before, 'nothing written');

      await sql(
        store,
        "INSERT INTO entry VALUES ('big-1', 100, 'expense', 5000000000000000, 'VND', 'food', '2027-04-10', '', 0, 1); " +
          "INSERT INTO entry VALUES ('big-2', 101, 'expense', 4007199254740992, 'VND', 'food', '2027-04-11', '', 0, 1);",
      );
      const overflow = await store.repository.monthTotals(month('2027-04'));
      checkEqual(overflow, { ok: false, reason: 'overflow', ids: ['big-1', 'big-2'] }, 'monthTotals of April');
      for (const result of [listed, totals, overflow]) {
        check(!/[0-9]{10}/.test(canonical(result)), `no number in ${canonical(result)}`);
      }
    },
  },
  {
    name: 'a save is refused when the stored seq or the next one is not a safe integer',
    async run({ env, open }) {
      for (const [id, seq] of [
        ['top-seq', '9007199254740991'],
        ['huge-seq', '9007199254740992'],
      ] as const) {
        const store = await open();
        await sql(store, `INSERT INTO entry VALUES ('${id}', ${seq}, 'expense', 45000, 'VND', 'food', '2027-04-10', '', 0, 1);`);
        // counts, not snapshot: a raw read of a seq above 2^53 - 1 throws on node:sqlite.
        checkEqual(
          await store.repository.createEntry(command(env.newId())),
          { status: 'not-committed', reason: 'stored-value-problem', ids: [id] },
          `a save after seq ${seq}`,
        );
        checkEqual(await counts(store), { entries: 1, receipts: 0 }, `nothing written after seq ${seq}`);
        const listed = await store.repository.listMonth(month('2027-04'));
        if (id === 'huge-seq') {
          checkEqual(listed, { ok: false, reason: 'stored-value-problem', ids: [id] }, 'a seq above 2^53 - 1 is reported');
        } else {
          check(listed.ok && listed.entries[0]?.seq === Number.MAX_SAFE_INTEGER, `seq 2^53 - 1 reads back: ${canonical(listed)}`);
        }
      }
    },
  },
  {
    name: 'the suite opener refuses names outside its prefix',
    async run({ env }) {
      const opened: string[] = [];
      const watched: SuiteEnvironment = {
        ...env,
        openDriver: (name) => {
          opened.push(name);
          return env.openDriver(name);
        },
      };
      for (const name of ['tallybook.db', 'ledger.db', 'storage-suite', 'xstorage-suite-a.db', 'storage-suite-../tallybook.db']) {
        let refused = false;
        try {
          openSuiteDatabase(watched, name);
        } catch (error) {
          refused = error instanceof SuiteNameError;
        }
        check(refused, `${name} is refused`);
      }
      checkEqual(opened, [], 'no file opened');
      const store = openSuiteDatabase(watched, `${SUITE_PREFIX}prefix-ok.db`);
      checkEqual((await store.opener.settled()).status, 'ready', 'a name with the prefix opens');
      await store.opener.close();
      checkEqual(opened, [`${SUITE_PREFIX}prefix-ok.db`], 'the one file opened');
    },
  },
  {
    name: 'the receipt keeps the hash and type only, and the entry its stored columns',
    async run({ env, open }) {
      const store = await open();
      const entry = committedEntry(await store.repository.createEntry(command(env.newId())), 'the fixed command');
      const receipts = await rows(store, 'SELECT * FROM mutation');
      checkEqual(receipts.length, 1, 'one receipt');
      const [receipt] = receipts as SqlRow[];
      checkEqual(
        [receipt?.commandType, receipt?.commandDigest, receipt?.resultId],
        ['create-entry', FIXED_DIGEST, entry.id],
        'receipt columns',
      );
      for (const value of Object.values(receipt ?? {})) {
        check(!String(value).includes('45000') && !String(value).includes('Cà phê'), `receipt column ${String(value)}`);
      }
      checkEqual(
        await rows(store, 'SELECT currency, revision, seq FROM entry WHERE id = ?', [entry.id]),
        [{ currency: 'VND', revision: 1, seq: 1 }],
        'entry columns',
      );
      const second = committedEntry(await store.repository.createEntry(command(env.newId(), { amount: 1 })), 'a second entry');
      checkEqual(second.seq, 2, 'the second seq');
    },
  },
  {
    name: 'a description is stored as typed',
    async run({ env, open }) {
      const store = await open();
      const nfd = 'Cà phê'.normalize('NFD');
      const typed = committedEntry(await store.repository.createEntry(command(env.newId(), { description: nfd })), 'NFD');
      checkEqual(
        await rows(store, 'SELECT description = ? AS same, description = ? AS nfc, length(description) AS chars FROM entry WHERE id = ?', [
          nfd,
          nfd.normalize('NFC'),
          typed.id,
        ]),
        [{ same: 1, nfc: 0, chars: nfd.length }],
        'NFD stored as typed',
      );
      checkEqual(typed.description, nfd, 'NFD read back');

      const empty = committedEntry(await store.repository.createEntry(command(env.newId(), { description: '' })), 'empty');
      checkEqual(
        await rows(store, 'SELECT typeof(description) AS type, description FROM entry WHERE id = ?', [empty.id]),
        [{ type: 'text', description: '' }],
        'empty stored',
      );
      checkEqual(empty.description, '', 'empty read back');

      const longest = 'ệ'.repeat(100);
      committedEntry(await store.repository.createEntry(command(env.newId(), { description: longest })), '100 characters');
      committedEntry(
        await store.repository.createEntry(command(env.newId(), { description: longest.normalize('NFD') })),
        '100 characters in NFD',
      );
      const listed = await store.repository.listMonth(month('2027-05'));
      check(listed.ok, 'listMonth is ok');
      checkEqual(
        listed.entries.map((e) => e.description).sort(),
        [nfd, '', longest, longest.normalize('NFD')].sort(),
        'descriptions as typed',
      );
    },
  },
  {
    name: 'hash and ID failures give device-error or defer to the receipt',
    async run({ env, open }) {
      let hashFails = false;
      let idFails = false;
      const store = await open({
        hash: (text) => (hashFails ? Promise.reject(new Error('hash failed')) : env.hash(text)),
        newId: () => {
          if (idFails) throw new Error('ID source failed');
          return env.newId();
        },
      });
      const first = command(env.newId());
      hashFails = true;
      checkEqual(await store.repository.createEntry(first), { status: 'not-committed', reason: 'device-error' }, 'hash throws');
      checkEqual(await counts(store), { entries: 0, receipts: 0 }, 'nothing stored after a hash failure');

      hashFails = false;
      const entry = committedEntry(await store.repository.createEntry(first), 'save');
      hashFails = true;
      checkEqual(await store.repository.createEntry(first), { status: 'unknown' }, 'hash throws with the receipt stored');
      checkEqual(await store.repository.resolveOperation(first.operationId), { status: 'committed', entry }, 'resolve');
      hashFails = false;

      idFails = true;
      checkEqual(
        await store.repository.createEntry(command(env.newId(), { amount: 2 })),
        { status: 'not-committed', reason: 'device-error' },
        'ID source throws',
      );
      checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'nothing stored after an ID failure');
      checkEqual(await store.repository.createEntry(first), { status: 'committed', replayed: true, entry }, 'ID source throws with the receipt stored');
    },
  },
  {
    name: 'reasons never come from error messages',
    async run({ env, open }) {
      const store = await open();
      for (const message of ['operation-reused', 'overflow', 'database or disk is full', 'device-error']) {
        store.current().failOn(/^INSERT INTO entry/, 'before', 1, () => Object.assign(new Error(message), { code: 'ERR_SQLITE_ERROR' }));
        checkEqual(
          await store.repository.createEntry(command(env.newId())),
          { status: 'not-committed', reason: 'storage-error' },
          `an insert error that reads ${message}`,
        );
        store.current().failOn(/FROM mutation WHERE operationId/, 'before', 1, () => new Error(message));
        checkEqual(
          await store.repository.createEntry(command(env.newId())),
          { status: 'not-committed', reason: 'storage-error' },
          `a receipt read error that reads ${message}`,
        );
      }
      checkEqual(await counts(store), { entries: 0, receipts: 0 }, 'stored rows');
    },
  },
];

/** The digest text of the fixed command, for the device's digest-literal case. */
export const FIXED_DIGEST_TEXT = createEntryDigestText(FIXED_COMMAND);
