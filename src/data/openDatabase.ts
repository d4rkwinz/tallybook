import { createEntryRepository, type EntryRepository, type RepositoryDeps } from './entryRepository';
import { checkSchema, migrate } from './migrations';
import { openConnection } from './sqlite/connection';
import type { OpenDriver, SqlDriver } from './sqlite/driver';
import { createQueue } from './sqlite/queue';
import { writeJob, type WriteHooks, type WriteResult } from './sqlite/runner';

// The opener owns the one connection and its queue. It opens, checks the
// schema and migrates in a queue slot, and every read, write and close after
// it waits its turn in the same queue. It closes the connection before it
// reports failed or too-new, retries only from failed, and never deletes or
// recreates a file.

export type OpenerState =
  | { status: 'opening' }
  | { status: 'ready' }
  | { status: 'failed'; error: unknown }
  | { status: 'too-new'; version: number }
  | { status: 'closed' };

export type OpenerOptions = {
  /** Hooks for the migration's write job; for the kill cases only. */
  migrationHooks?: WriteHooks;
  /** What the repository reads from the device; a missing source gives device-error. */
  entries?: Partial<RepositoryDeps>;
};

export type DatabaseOpener = {
  getState(): OpenerState;
  subscribe(listener: (state: OpenerState) => void): () => void;
  /** Opens again from failed; does nothing in any other state. */
  retry(): Promise<void>;
  /** Resolves with the state once every job queued so far has settled. */
  settled(): Promise<OpenerState>;
  /** A write job on the connection; not-committed when the opener is not ready. */
  write<T>(work: (driver: SqlDriver) => Promise<T>, hooks?: WriteHooks): Promise<WriteResult<T>>;
  /** A read outside any transaction; rejects when the opener is not ready. */
  read<T>(work: (driver: SqlDriver) => Promise<T>): Promise<T>;
  /** Closes the connection in its queue slot; the opener ends in closed. */
  close(): Promise<void>;
  /** Entries on this connection, through the same queue. */
  repository: EntryRepository;
};

export class OpenerNotReadyError extends Error {
  constructor(state: OpenerState) {
    super(`the database is not ready (${state.status})`);
    this.name = 'OpenerNotReadyError';
  }
}

function missing(source: string): () => never {
  return () => {
    throw new Error(`no ${source} was given to the opener`);
  };
}

async function closeQuietly(driver: SqlDriver): Promise<unknown> {
  try {
    await driver.close();
    return undefined;
  } catch (error) {
    return error;
  }
}

function reportSubscriberError(error: unknown): void {
  try {
    console.error('a database opener subscriber threw', error);
  } catch {
    // Reporting must never throw into the opener.
  }
}

export function createDatabaseOpener(openDriver: OpenDriver, options: OpenerOptions = {}): DatabaseOpener {
  const queue = createQueue();
  const listeners = new Set<(state: OpenerState) => void>();
  let state: OpenerState = { status: 'opening' };
  let connection: SqlDriver | null = null;

  // A subscriber that throws never changes a save's result or the opener's
  // state: its error is reported to the console and the others are still called.
  const setState = (next: OpenerState) => {
    state = next;
    for (const listener of [...listeners]) {
      try {
        listener(next);
      } catch (error) {
        reportSubscriberError(error);
      }
    }
  };

  /** Opens, checks and migrates; on any failure the connection is closed first. */
  async function open(): Promise<void> {
    // closed is final: an open queued behind close() does nothing.
    if (state.status === 'closed') return;
    let driver: SqlDriver;
    try {
      driver = await openConnection(openDriver);
    } catch (error) {
      setState({ status: 'failed', error });
      return;
    }
    const refuse = async (next: OpenerState) => {
      await closeQuietly(driver);
      setState(next);
    };
    try {
      let schema = await checkSchema(driver);
      if (schema.kind === 'new') {
        const migrated = await migrate(driver, options.migrationHooks);
        if (migrated.status !== 'committed') {
          await refuse({ status: 'failed', error: migrated.error });
          return;
        }
        schema = await checkSchema(driver);
      }
      if (schema.kind === 'ready') {
        connection = driver;
        setState({ status: 'ready' });
      } else if (schema.kind === 'too-new') {
        await refuse({ status: 'too-new', version: schema.version });
      } else {
        await refuse({ status: 'failed', error: new Error(schema.kind === 'failed' ? schema.reason : 'not migrated') });
      }
    } catch (error) {
      await refuse({ status: 'failed', error });
    }
  }

  /**
   * Closes a connection the runner reported broken and opens a new one. On
   * failure the opener is failed and later jobs never reach the old
   * connection. Returns the close error, if any, for logs.
   */
  async function replaceConnection(): Promise<unknown> {
    const old = connection;
    connection = null;
    const closeError = old ? await closeQuietly(old) : undefined;
    setState({ status: 'opening' });
    await open();
    return closeError;
  }

  void queue.run(open);

  const opener: Omit<DatabaseOpener, 'repository'> = {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async retry() {
      if (state.status !== 'failed') {
        await queue.run(async () => undefined);
        return;
      }
      setState({ status: 'opening' });
      await queue.run(open);
    },
    settled: () => queue.run(async () => state),
    write<T>(work: (driver: SqlDriver) => Promise<T>, hooks?: WriteHooks) {
      return queue.run(async (): Promise<WriteResult<T>> => {
        if (state.status !== 'ready' || !connection) {
          return { status: 'not-committed', error: new OpenerNotReadyError(state), broken: false };
        }
        const result = await writeJob(connection, work, hooks);
        if (result.status === 'committed' || !result.broken) return result;
        // Same queue slot: no job runs on the old connection after this one.
        const closeError = await replaceConnection();
        if (closeError === undefined) return result;
        return { ...result, details: [...(result.details ?? []), closeError] };
      });
    },
    read<T>(work: (driver: SqlDriver) => Promise<T>) {
      return queue.run(async () => {
        if (state.status !== 'ready' || !connection) throw new OpenerNotReadyError(state);
        return work(connection);
      });
    },
    close() {
      return queue.run(async () => {
        const driver = connection;
        connection = null;
        if (driver) await closeQuietly(driver);
        setState({ status: 'closed' });
      });
    },
  };

  const deps: RepositoryDeps = {
    clock: options.entries?.clock ?? missing('clock'),
    newId: options.entries?.newId ?? missing('ID source'),
    hash: options.entries?.hash ?? (async () => missing('hash')()),
    now: options.entries?.now ?? Date.now,
  };
  return { ...opener, repository: createEntryRepository(opener, deps) };
}
