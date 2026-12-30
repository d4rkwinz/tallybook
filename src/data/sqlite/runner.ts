import type { SqlDriver } from './driver';

// The own transaction runner (design.md, "Runner"). It runs inside one queue
// slot and gives one of three results:
// - committed: COMMIT resolved and no transaction is open afterwards;
// - not-committed: the job stopped before COMMIT and nothing it wrote is kept;
// - unknown: COMMIT or a later step failed, so the write may be on disk.
// `broken` says the connection can no longer be trusted: the caller replaces
// it before the next job. A ROLLBACK is sent only for a transaction this job
// began and that is still open. The first error is kept; later ones go to
// `details`, for logs only.

export type WriteHooks = {
  /** Runs after the work, before COMMIT. For the kill cases only. */
  beforeCommit?: () => void | Promise<void>;
  /** Runs after a confirmed COMMIT. For the kill cases only. */
  afterCommit?: () => void | Promise<void>;
};

export type WriteResult<T> =
  | { status: 'committed'; value: T; broken: false }
  | { status: 'not-committed'; error: unknown; broken: boolean; details?: unknown[] }
  | { status: 'unknown'; error: unknown; broken: boolean; details?: unknown[] };

type Ended = { status: 'not-committed' | 'unknown'; error: unknown; broken: boolean; details?: unknown[] };

function ended(status: Ended['status'], error: unknown, broken: boolean, details: unknown[]): Ended {
  return details.length > 0 ? { status, error, broken, details } : { status, error, broken };
}

/** Reads inTransaction(); a throw is kept in `details` and reported as null. */
async function readOpen(driver: SqlDriver, details: unknown[]): Promise<boolean | null> {
  try {
    return await driver.inTransaction();
  } catch (error) {
    details.push(error);
    return null;
  }
}

/** Rolls back an open transaction; false when the connection is now broken. */
async function rollBack(driver: SqlDriver, details: unknown[]): Promise<boolean> {
  try {
    await driver.exec('ROLLBACK');
  } catch (error) {
    details.push(error);
    return false;
  }
  return (await readOpen(driver, details)) === false;
}

export async function writeJob<T>(
  driver: SqlDriver,
  work: (driver: SqlDriver) => Promise<T>,
  hooks: WriteHooks = {},
): Promise<WriteResult<T>> {
  const details: unknown[] = [];

  // 1. BEGIN. If it fails this job owns no transaction: never ROLLBACK here,
  // because an open transaction would belong to someone else.
  try {
    await driver.exec('BEGIN IMMEDIATE');
  } catch (error) {
    const open = await readOpen(driver, details);
    return ended('not-committed', error, open !== false, details);
  }
  if ((await readOpen(driver, details)) !== true) {
    return ended('not-committed', new Error('no transaction is open after BEGIN'), true, details);
  }

  // 2. Work and the hook before COMMIT.
  let value: T;
  try {
    value = await work(driver);
    await hooks.beforeCommit?.();
  } catch (error) {
    const open = await readOpen(driver, details);
    if (open === null) return ended('not-committed', error, true, details);
    if (!open) return ended('not-committed', error, false, details);
    const clean = await rollBack(driver, details);
    return ended('not-committed', error, !clean, details);
  }

  // 3. COMMIT. From here on a failure may have kept the write.
  try {
    await driver.exec('COMMIT');
  } catch (error) {
    const open = await readOpen(driver, details);
    if (open === null) return ended('unknown', error, true, details);
    if (!open) return ended('unknown', error, false, details);
    const clean = await rollBack(driver, details);
    return ended('unknown', error, !clean, details);
  }

  // 4. A resolved COMMIT must leave no transaction open.
  const open = await readOpen(driver, details);
  if (open !== false) {
    const error = open === null ? details[0] : new Error('a transaction is still open after COMMIT');
    return ended('unknown', error, true, open === null ? details.slice(1) : details);
  }
  try {
    await hooks.afterCommit?.();
  } catch (error) {
    return ended('unknown', error, false, details);
  }
  return { status: 'committed', value, broken: false };
}
