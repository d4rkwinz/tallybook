import { createEntryDigestText } from '../commandDigest';
import type { RepositoryDeps } from '../entryRepository';
import {
  check,
  checkEqual,
  FIXED_COMMAND,
  FIXED_DIGEST,
  openSuiteDatabase,
  runStorageCase,
  SHARED_CASES,
  type SuiteEnvironment,
  type SuiteStore,
} from './storageSuite';
import { GUARD_CASES } from './storageGuardCases';

export const SUITE_MARKER = 'tallybook-storage-suite';
export const STATE_DATABASE = 'storage-suite-state.db';
const KILL_BEFORE_DATABASE = 'storage-suite-kill-before.db';
const KILL_AFTER_DATABASE = 'storage-suite-kill-after.db';
export const KILL_MIGRATION_DATABASE = 'storage-suite-kill-migration.db';
export const KILL_SPILLED_DATABASE = 'storage-suite-kill-spilled.db';
const FILLER_ROWS = 300;
const FILLER_BODY = "replace(hex(zeroblob(500)), '0', 'f')";
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type DevicePlatform = {
  env: SuiteEnvironment;
  /** Prints one line; the device prints it with console.log. */
  log(line: string): void;
  /** Called at a PAUSE line; on the device it never settles, the host kills the process. */
  pause(): Promise<never>;
};

type State = { phase: number; passed: number; failed: number; killBefore: string; killAfter: string };

async function readState(store: SuiteStore): Promise<State> {
  await sql(store, 'CREATE TABLE IF NOT EXISTS suite_state (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) STRICT');
  const rows = await store.opener.read((d) => d.all<{ key: string; value: string }>('SELECT key, value FROM suite_state'));
  const value = (key: string) => rows.find((row) => row.key === key)?.value;
  return {
    phase: Number(value('phase') ?? 1),
    passed: Number(value('passed') ?? 0),
    failed: Number(value('failed') ?? 0),
    killBefore: value('killBefore') ?? '',
    killAfter: value('killAfter') ?? '',
  };
}

async function writeState(store: SuiteStore, state: State): Promise<void> {
  const result = await store.opener.write(async (d) => {
    for (const [key, value] of Object.entries(state)) {
      await d.run('INSERT INTO suite_state (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value', [
        key,
        String(value),
      ]);
    }
  });
  check(result.status === 'committed', 'the suite state is saved');
}

async function sql(store: SuiteStore, statement: string): Promise<void> {
  const result = await store.opener.write((d) => d.exec(statement));
  check(result.status === 'committed', `raw SQL commits: ${statement}`);
}

async function counts(store: SuiteStore) {
  const row = await store.opener.read((d) =>
    d.get('SELECT (SELECT count(*) FROM entry) AS entries, (SELECT count(*) FROM mutation) AS receipts'),
  );
  return { entries: Number(row?.entries), receipts: Number(row?.receipts) };
}

const deviceDeps = (env: SuiteEnvironment): Partial<RepositoryDeps> => ({ newId: env.newId, hash: env.hash });

export async function runDeviceSuite({ env, log, pause }: DevicePlatform): Promise<void> {
  const say = (line: string) => log(`${SUITE_MARKER} ${line}`);
  say('start');
  const stateStore = openSuiteDatabase(env, STATE_DATABASE);
  const state = await readState(stateStore);
  say(`phase ${state.phase}`);

  const record = async (name: string, run: () => Promise<void>) => {
    try {
      await run();
      state.passed += 1;
      say(`pass ${name}`);
    } catch (error) {
      state.failed += 1;
      say(`fail ${name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  if (state.phase === 1) {
    const engine = await stateStore.opener.read((d) => d.get<{ version: string }>('SELECT sqlite_version() AS version'));
    say(`sqlite ${String(engine?.version)}`);
    for (const [index, storageCase] of SHARED_CASES.entries()) {
      await record(storageCase.name, () => runStorageCase(storageCase, env, `case-${index}`));
    }
    for (const [index, guardCase] of GUARD_CASES.entries()) {
      await record(guardCase.name, () => runStorageCase(guardCase, env, `guard-${index}`));
    }
    await record('operation-id-uuid-v4', async () => {
      const first = env.newId();
      const second = env.newId();
      say(`operation-id-uuid-v4 ${first} ${second}`);
      check(UUID_V4.test(first) && UUID_V4.test(second) && first !== second, 'two different version 4 UUIDs');
    });
    await record('digest-literal', async () => {
      const digest = await env.hash(createEntryDigestText(FIXED_COMMAND));
      say(`digest-literal ${digest}`);
      checkEqual(digest, FIXED_DIGEST, 'the digest of the fixed command');
    });
    state.phase = 2;
    state.killBefore = env.newId();
    await writeState(stateStore, state);
    await stateStore.opener.close();

    const store = openSuiteDatabase(env, KILL_BEFORE_DATABASE, deviceDeps(env));
    await store.repository.createEntry(
      { operationId: state.killBefore, ...FIXED_COMMAND },
      {
        beforeCommit: () => {
          say('PAUSE before-commit');
          return pause();
        },
      },
    );
    return;
  }

  if (state.phase === 2) {
    await record('kill-before-commit', async () => {
      const store = openSuiteDatabase(env, KILL_BEFORE_DATABASE, deviceDeps(env));
      try {
        checkEqual(await store.opener.settled(), { status: 'ready' }, 'the database after the kill');
        checkEqual(await counts(store), { entries: 0, receipts: 0 }, 'nothing stored by the killed save');
        const integrity = await store.opener.read((d) => d.all('PRAGMA integrity_check'));
        checkEqual(integrity, [{ integrity_check: 'ok' }], 'integrity_check');
        const retried = await store.repository.createEntry({ operationId: state.killBefore, ...FIXED_COMMAND });
        check(retried.status === 'committed' && !retried.replayed && retried.entry !== null, 'the retry stores the entry');
        checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'one entry after the retry');
      } finally {
        await store.opener.close();
      }
    });
    state.phase = 3;
    state.killAfter = env.newId();
    await writeState(stateStore, state);
    await stateStore.opener.close();

    const store = openSuiteDatabase(env, KILL_AFTER_DATABASE, deviceDeps(env));
    await store.repository.createEntry(
      { operationId: state.killAfter, ...FIXED_COMMAND },
      {
        afterCommit: () => {
          say('PAUSE after-commit');
          return pause();
        },
      },
    );
    return;
  }

  if (state.phase === 3) {
    await record('kill-after-commit', async () => {
      const store = openSuiteDatabase(env, KILL_AFTER_DATABASE, deviceDeps(env));
      try {
        checkEqual(await store.opener.settled(), { status: 'ready' }, 'the database after the kill');
        checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'the killed save is stored once');
        const stored = await store.repository.resolveOperation(state.killAfter);
        check(stored.status === 'committed' && stored.entry !== null, 'the receipt resolves to the entry');
        const retried = await store.repository.createEntry({ operationId: state.killAfter, ...FIXED_COMMAND });
        checkEqual(retried, { status: 'committed', replayed: true, entry: stored.entry }, 'the retry returns the stored entry');
        checkEqual(await counts(store), { entries: 1, receipts: 1 }, 'nothing new after the retry');
      } finally {
        await store.opener.close();
      }
    });
    state.phase = 4;
    await writeState(stateStore, state);
    await stateStore.opener.close();

    const store = openSuiteDatabase(env, KILL_MIGRATION_DATABASE, deviceDeps(env), {
      migrationHooks: {
        beforeCommit: () => {
          say('PAUSE inside-migration-1');
          return pause();
        },
      },
    });
    await store.opener.settled();
    return;
  }

  if (state.phase === 4) {
    await record('kill-inside-migration-1', async () => {
      const raw = await env.openDriver(KILL_MIGRATION_DATABASE);
      try {
        const version = await raw.get<{ user_version: number }>('PRAGMA user_version');
        const tables = await raw.all('SELECT name FROM sqlite_master');
        checkEqual({ version: version?.user_version, tables }, { version: 0, tables: [] }, 'the file after the kill');
      } finally {
        await raw.close();
      }
      const store = openSuiteDatabase(env, KILL_MIGRATION_DATABASE, deviceDeps(env));
      try {
        checkEqual(await store.opener.settled(), { status: 'ready' }, 'the opener migrates after the kill');
        const integrity = await store.opener.read((d) => d.all('PRAGMA integrity_check'));
        checkEqual(integrity, [{ integrity_check: 'ok' }], 'integrity_check');
        const saved = await store.repository.createEntry({ operationId: env.newId(), ...FIXED_COMMAND });
        check(saved.status === 'committed', 'a save commits after the migration');
      } finally {
        await store.opener.close();
      }
    });
    state.phase = 5;
    await writeState(stateStore, state);
    await stateStore.opener.close();

    const store = openSuiteDatabase(env, KILL_SPILLED_DATABASE, deviceDeps(env));
    await store.opener.settled();
    await sql(
      store,
      `CREATE TABLE filler (id INTEGER PRIMARY KEY, body TEXT NOT NULL) STRICT; INSERT INTO filler (id, body) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ${FILLER_ROWS}) SELECT i, ${FILLER_BODY} FROM n;`,
    );
    const committed = await store.opener.read(async (d) => {
      await d.exec('PRAGMA cache_size = 1');
      return d.get<{ size: number }>('SELECT page_count * page_size AS size FROM pragma_page_count(), pragma_page_size()');
    });
    await store.opener.write(
      async (d) => {
        await d.exec('UPDATE filler SET body = upper(body)');
        await d.exec(
          `INSERT INTO filler (id, body) WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 1000) SELECT ${FILLER_ROWS} + i, ${FILLER_BODY} FROM n`,
        );
        await d.exec(
          "INSERT INTO entry VALUES ('spilled-entry', 1, 'expense', 45000, 'VND', 'food', '2027-05-19', '', 0, 1); INSERT INTO mutation VALUES ('spilled-operation', 'create-entry', 'digest', 'spilled-entry', 0)",
        );
      },
      {
        beforeCommit: () => {
          say(`PAUSE before-commit-spilled grow-past=${Number(committed?.size)} file=${KILL_SPILLED_DATABASE}`);
          return pause();
        },
      },
    );
    return;
  }

  if (state.phase === 5) {
    await record('kill-before-commit-spilled', async () => {
      const store = openSuiteDatabase(env, KILL_SPILLED_DATABASE, deviceDeps(env));
      try {
        checkEqual(await store.opener.settled(), { status: 'ready' }, 'the database after the kill');
        const filler = await store.opener.read((d) =>
          d.get(`SELECT count(*) AS fillerRows, sum(body = ${FILLER_BODY}) AS committedRows FROM filler`),
        );
        checkEqual(
          filler,
          { fillerRows: FILLER_ROWS, committedRows: FILLER_ROWS },
          'the filler rows read back as committed',
        );
        checkEqual(await counts(store), { entries: 0, receipts: 0 }, 'no entry or receipt of the killed job');
        const integrity = await store.opener.read((d) => d.all('PRAGMA integrity_check'));
        checkEqual(integrity, [{ integrity_check: 'ok' }], 'integrity_check');
      } finally {
        await store.opener.close();
      }
    });
    state.phase = 6;
    await writeState(stateStore, state);
    await stateStore.opener.close();
    say(`summary: ${state.passed} passed, ${state.failed} failed`);
    return;
  }

  await stateStore.opener.close();
  say(`done: ${state.passed} passed, ${state.failed} failed`);
}
