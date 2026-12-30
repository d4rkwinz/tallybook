import type { CreateEntryCommand } from '../entryRepository';
import { parseLocalMonth, type LocalMonth } from '../../shared/rules/localDate';
import { check, checkEqual, FIXED_COMMAND, SuiteCheckError, type StorageCase, type SuiteStore } from './storageSuite';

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
];
