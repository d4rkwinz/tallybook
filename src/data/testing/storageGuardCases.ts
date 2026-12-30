import type { CreateEntryCommand } from '../entryRepository';
import { OLD_VERSION_1 } from '../migrations';
import { parseLocalMonth, type LocalMonth } from '../../shared/rules/localDate';
import { MIGRATION_1_BEFORE_DATE_CHECK } from './migration1BeforeDateCheck';
import {
  check,
  checkEqual,
  FIXED_COMMAND,
  openSuiteDatabase,
  SUITE_PREFIX,
  SuiteCheckError,
  type StorageCase,
  type SuiteStore,
} from './storageSuite';

const may = (): LocalMonth => {
  const parsed = parseLocalMonth('2027-05');
  if (!parsed.ok) throw new SuiteCheckError('bad month 2027-05');
  return parsed.value;
};

function guardCommand(operationId: string, change: Partial<CreateEntryCommand> = {}): CreateEntryCommand {
  return { operationId, ...FIXED_COMMAND, ...change };
}

async function guardCounts(store: SuiteStore): Promise<{ entries: number; receipts: number }> {
  const [row] = await store.opener.read((d) =>
    d.all('SELECT (SELECT count(*) FROM entry) AS entries, (SELECT count(*) FROM mutation) AS receipts'),
  );
  return { entries: Number(row?.entries), receipts: Number(row?.receipts) };
}

async function storeUnchecked(store: SuiteStore, rows: readonly string[]): Promise<void> {
  const inserts = rows
    .map(
      (values) =>
        `INSERT INTO entry VALUES (${values.replace('<seq>', '(SELECT coalesce(max(seq), 0) + 1 FROM entry)')});`,
    )
    .join(' ');
  const result = await store.opener.write((d) =>
    d.exec(`PRAGMA ignore_check_constraints = ON; ${inserts} PRAGMA ignore_check_constraints = OFF;`),
  );
  check(result.status === 'committed', 'rows stored without their checks');
}

const sorted = (ids: readonly string[]) => [...ids].sort();

export const GUARD_CASES: StorageCase[] = [
  {
    name: 'a date that is no real day is refused by SQL, and a stored one or another currency is reported by entry ID',
    async run({ env, open }) {
      const store = await open();
      const refused = await store.opener.write((d) =>
        d.exec("INSERT INTO entry VALUES ('guard-checked', 1, 'expense', 1000, 'VND', 'food', '2027-05-32', '', 0, 1)"),
      );
      checkEqual(refused.status, 'not-committed', 'an insert dated 2027-05-32 with checks on');

      const valid = await store.repository.createEntry(guardCommand(env.newId()));
      check(valid.status === 'committed', 'a valid May entry commits');
      await storeUnchecked(store, [
        "'guard-bad-day', <seq>, 'expense', 1000, 'VND', 'food', '2027-05-32', '', 0, 1",
        "'guard-time', <seq>, 'expense', 1000, 'VND', 'food', '2027-05-19T10:00', '', 0, 1",
        "'guard-usd', <seq>, 'expense', 1000, 'USD', 'food', '2027-05-20', '', 0, 1",
      ]);
      const problemIds = ['guard-bad-day', 'guard-time', 'guard-usd'];

      const listed = await store.repository.listMonth(may());
      checkEqual(
        listed.ok ? listed : { ...listed, ids: 'ids' in listed ? sorted(listed.ids) : [] },
        { ok: false, reason: 'stored-value-problem', ids: problemIds },
        'listMonth names the three rows',
      );
      const totals = await store.repository.monthTotals(may());
      checkEqual(
        totals.ok ? totals : { ...totals, ids: 'ids' in totals ? sorted(totals.ids) : [] },
        { ok: false, reason: 'stored-value-problem', ids: problemIds },
        'monthTotals names the three rows',
      );

      const fresh = await open();
      await storeUnchecked(fresh, ["'guard-ceiling', <seq>, 'expense', 9007199254740991, 'VND', 'food', '2027-05-32', '', 0, 1"]);
      checkEqual(
        await fresh.repository.createEntry(guardCommand(env.newId(), { amount: 1 })),
        { status: 'not-committed', reason: 'overflow' },
        'a save of 1 VND beside a stored ceiling dated 2027-05-32',
      );
      checkEqual(await guardCounts(fresh), { entries: 1, receipts: 0 }, 'nothing written by the refused save');
    },
  },
  {
    name: 'a broken connection is replaced and the next save commits',
    async run({ env, open }) {
      const store = await open();
      const first = store.current();
      first.failOn('COMMIT');
      first.failOn('ROLLBACK');
      const broken = guardCommand(env.newId());
      checkEqual(await store.repository.createEntry(broken), { status: 'unknown' }, 'COMMIT and ROLLBACK both throw');
      checkEqual(first.closed, true, 'the first driver is closed');
      checkEqual(store.factory.drivers.length, 2, 'a second driver is opened');
      checkEqual(
        await store.repository.resolveOperation(broken.operationId),
        { status: 'not-committed' },
        'resolve after the broken save',
      );
      const next = await store.repository.createEntry(guardCommand(env.newId()));
      check(next.status === 'committed', 'the next save commits on the new connection');
      checkEqual(store.current() === first, false, 'the save ran on the new driver');
      checkEqual(await guardCounts(store), { entries: 1, receipts: 1 }, 'entries equal receipts');
    },
  },
  {
    name: 'a description with half an emoji is refused and writes nothing',
    async run({ env, open }) {
      const store = await open();
      const party = '🎉';
      for (const description of [`Tiệc ${party.charAt(0)}`, `${party.charAt(1)} tiệc`]) {
        checkEqual(
          await store.repository.createEntry(guardCommand(env.newId(), { description })),
          { status: 'not-committed', reason: 'lone-surrogate' },
          `a create with ${description.length} code units and half an emoji`,
        );
      }
      checkEqual(await guardCounts(store), { entries: 0, receipts: 0 }, 'nothing written');
      const whole = `Tiệc ${party}`;
      const saved = await store.repository.createEntry(guardCommand(env.newId(), { description: whole }));
      check(saved.status === 'committed' && saved.entry !== null, 'the whole emoji commits');
      const [row] = await store.opener.read((d) =>
        d.all<{ description: string; bytes: string }>('SELECT description, hex(CAST(description AS BLOB)) AS bytes FROM entry'),
      );
      checkEqual(row?.description, whole, 'the description reads back the same');
      checkEqual(row?.bytes, '5469E1BB876320F09F8E89', 'the description is stored as UTF-8');
    },
  },
  {
    name: 'a version 1 file made before the date check is refused on the device',
    async run({ env }) {
      const name = `${SUITE_PREFIX}guard-old-schema-${env.newId()}.db`;
      const readRaw = async () => {
        const raw = await env.openDriver(name);
        try {
          const version = await raw.get<{ user_version: number }>('PRAGMA user_version');
          const schema = await raw.all<{ sql: string }>('SELECT sql FROM sqlite_master ORDER BY name');
          return { version: version?.user_version, schema: schema.map((r) => r.sql) };
        } finally {
          await raw.close();
        }
      };
      const raw = await env.openDriver(name);
      try {
        for (const statement of MIGRATION_1_BEFORE_DATE_CHECK) await raw.exec(statement);
      } finally {
        await raw.close();
      }
      const before = await readRaw();
      checkEqual(before.version, 1, 'the old file is at version 1');

      const store = openSuiteDatabase(env, name);
      try {
        const state = await store.opener.settled();
        checkEqual(
          state.status === 'failed' ? String((state.error as Error).message) : state.status,
          OLD_VERSION_1,
          'the opener refuses the old file',
        );
      } finally {
        await store.opener.close();
      }
      checkEqual(await readRaw(), before, 'the old file is unchanged');
    },
  },
];
