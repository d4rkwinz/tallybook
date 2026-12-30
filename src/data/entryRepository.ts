import { checkAmount, type AmountValueError } from '../shared/rules/amount';
import { checkedAdd, checkedSum } from '../shared/rules/checkedMath';
import { checkCategoryForKind, checkDescription, checkEntryKind, ENTRY_KINDS } from '../shared/rules/entry';
import {
  checkEntryDate,
  monthOf,
  parseLocalDate,
  type LocalDate,
  type LocalDateError,
  type LocalMonth,
} from '../shared/rules/localDate';
import { CREATE_ENTRY, createEntryDigestText } from './commandDigest';
import { decodeEntry, ENTRY_COLUMNS, type StoredEntry } from './decodeEntry';
import type { SqlDriver } from './sqlite/driver';
import type { WriteHooks, WriteResult } from './sqlite/runner';

// Entries are created once per operation ID. A create hashes its command
// before the job, then, inside one write job: looks up the receipt first, so a
// retry is answered from what is stored; validates with the money and date
// rules; folds the month total of its kind with checked math; and inserts the
// entry and its receipt. Every reason comes from this code path; an error's
// message is never read.

export type EntryOutcome =
  | { entry: StoredEntry; reason?: undefined }
  | { entry: null; reason: 'deleted' | 'stored-value-problem' };

export type CreateRefusal =
  | 'operation-reused'
  | 'overflow'
  | 'stored-value-problem'
  | AmountValueError
  | LocalDateError
  | 'future'
  | 'unknown-kind'
  | 'unknown-category'
  | 'category-kind-mismatch'
  | 'too-long';

export type SaveResult =
  | ({ status: 'committed'; replayed: boolean } & EntryOutcome)
  | { status: 'not-committed'; reason: CreateRefusal | 'storage-error' | 'device-error'; ids?: string[] }
  | { status: 'unknown' };

export type ResolveResult = ({ status: 'committed' } & EntryOutcome) | { status: 'not-committed' } | { status: 'unknown' };

export type MonthList =
  | { ok: true; entries: StoredEntry[] }
  | { ok: false; reason: 'stored-value-problem'; ids: string[] }
  | { ok: false; reason: 'storage-error' };

export type MonthTotals =
  | { ok: true; expense: number; income: number }
  | { ok: false; reason: 'stored-value-problem' | 'overflow'; ids: string[] }
  | { ok: false; reason: 'storage-error' };

export type CreateEntryCommand = {
  operationId: string;
  kind: string;
  amount: number;
  categoryCode: string;
  localDate: string;
  description: string;
};

export type RepositoryDeps = {
  /** Today in the device's zone, read at save time. */
  clock: () => LocalDate;
  /** A new entry ID (a version 4 UUID on the device). */
  newId: () => string;
  /** Lowercase hex SHA-256 of a text. */
  hash: (text: string) => Promise<string>;
  /** Wall-clock milliseconds for createdAt; for information only. */
  now: () => number;
};

/** The queued jobs the repository runs on; the opener provides them. */
export type JobRunner = {
  write<T>(work: (driver: SqlDriver) => Promise<T>, hooks?: WriteHooks): Promise<WriteResult<T>>;
  read<T>(work: (driver: SqlDriver) => Promise<T>): Promise<T>;
};

export type EntryRepository = {
  /** `hooks` exist for the kill tests only. */
  createEntry(command: CreateEntryCommand, hooks?: WriteHooks): Promise<SaveResult>;
  resolveOperation(operationId: string): Promise<ResolveResult>;
  listMonth(month: LocalMonth): Promise<MonthList>;
  monthTotals(month: LocalMonth): Promise<MonthTotals>;
};

/** Thrown inside the write job to end it, without a write, with a decided result. */
class Answer {
  constructor(readonly result: SaveResult) {}
}

const refuse = (reason: CreateRefusal | 'device-error', ids?: string[]): Answer =>
  new Answer(ids ? { status: 'not-committed', reason, ids } : { status: 'not-committed', reason });

const GUARDED_AMOUNT = "CASE WHEN typeof(amount) = 'integer' AND amount BETWEEN 1 AND 9007199254740991 THEN amount END AS amount";

const monthRange = (month: LocalMonth): [string, string] => [`${month}-`, `${month}.`];

const MONTH_RANGE = 'localDate >= ? AND localDate < ?';

async function readOutcome(driver: SqlDriver, id: string): Promise<EntryOutcome> {
  const row = await driver.get(`SELECT ${ENTRY_COLUMNS} FROM entry WHERE id = ?`, [id]);
  if (!row) return { entry: null, reason: 'deleted' };
  const decoded = decodeEntry(row);
  return decoded.ok ? { entry: decoded.entry } : { entry: null, reason: 'stored-value-problem' };
}

// The highest seq whose successor is still a safe integer.
const LAST_SEQ = '9007199254740990';

/**
 * The next seq, read without the engine's number conversion: a stored seq that
 * is not a safe integer, or whose successor would not be one, refuses the save
 * and names those entries.
 */
async function nextSeq(driver: SqlDriver): Promise<number> {
  const next = await driver.get<{ seq: number | null }>(
    `SELECT CASE WHEN max(seq) IS NULL THEN 1 WHEN max(seq) BETWEEN 1 AND ${LAST_SEQ} THEN max(seq) + 1 END AS seq FROM entry`,
  );
  if (typeof next?.seq === 'number' && Number.isSafeInteger(next.seq)) return next.seq;
  const rows = await driver.all<{ id: string }>(`SELECT id FROM entry WHERE seq > ${LAST_SEQ} OR seq < 1 ORDER BY id`);
  throw refuse('stored-value-problem', rows.map((r) => String(r.id)));
}

type Receipt = { commandType: unknown; commandDigest: unknown; resultId: unknown };

async function readReceipt(driver: SqlDriver, operationId: string): Promise<Receipt | null> {
  return driver.get<Receipt>('SELECT commandType, commandDigest, resultId FROM mutation WHERE operationId = ?', [
    operationId,
  ]);
}

type Valid = {
  kind: StoredEntry['kind'];
  amount: number;
  categoryCode: StoredEntry['categoryCode'];
  localDate: LocalDate;
  description: string;
};

function validate(command: CreateEntryCommand, today: LocalDate): Valid | Answer {
  const kind = checkEntryKind(command.kind);
  if (!kind.ok) return refuse(kind.reason);
  const amount = checkAmount(command.amount);
  if (!amount.ok) return refuse(amount.reason);
  const date = parseLocalDate(command.localDate);
  if (!date.ok) return refuse(date.reason);
  const notFuture = checkEntryDate(date.value, { today });
  if (!notFuture.ok) return refuse(notFuture.reason);
  const category = checkCategoryForKind(kind.value, command.categoryCode);
  if (!category.ok) return refuse(category.reason);
  const description = checkDescription(command.description);
  if (!description.ok) return refuse(description.reason);
  return {
    kind: kind.value,
    amount: amount.value,
    categoryCode: category.value,
    localDate: notFuture.value,
    description: command.description,
  };
}

/** Refuses a save whose month total of its kind would leave the safe integers. */
async function checkMonthTotal(driver: SqlDriver, valid: Valid): Promise<void> {
  const [from, to] = monthRange(monthOf(valid.localDate));
  const rows = await driver.all<{ id: unknown; amount: unknown }>(
    `SELECT id, ${GUARDED_AMOUNT} FROM entry WHERE kind = ? AND ${MONTH_RANGE} ORDER BY id`,
    [valid.kind, from, to],
  );
  const bad = rows.filter((row) => !Number.isSafeInteger(row.amount)).map((row) => String(row.id));
  if (bad.length > 0) throw refuse('stored-value-problem', bad);
  const total = checkedSum(rows.map((row) => row.amount as number));
  if (!total.ok || !checkedAdd(total.value, valid.amount).ok) throw refuse('overflow');
}

type TotalRow = { id: unknown; kind: unknown; amount: unknown; currency: unknown; localDate: unknown };

const countable = (row: TotalRow): boolean =>
  Number.isSafeInteger(row.amount) &&
  (ENTRY_KINDS as readonly unknown[]).includes(row.kind) &&
  row.currency === 'VND' &&
  typeof row.localDate === 'string' &&
  parseLocalDate(row.localDate).ok;

function device<T>(read: () => T): T {
  try {
    return read();
  } catch {
    throw refuse('device-error');
  }
}

export function createEntryRepository(jobs: JobRunner, deps: RepositoryDeps): EntryRepository {
  return {
    async createEntry(command, hooks) {
      let digest: string | undefined;
      try {
        digest = await deps.hash(createEntryDigestText(command));
      } catch {
        digest = undefined;
      }

      const result = await jobs.write(async (driver): Promise<StoredEntry> => {
        const receipt = await readReceipt(driver, command.operationId);
        if (receipt) {
          if (digest === undefined) throw new Answer({ status: 'unknown' });
          if (receipt.commandType !== CREATE_ENTRY || receipt.commandDigest !== digest) throw refuse('operation-reused');
          let outcome: EntryOutcome;
          try {
            outcome = await readOutcome(driver, String(receipt.resultId));
          } catch {
            throw new Answer({ status: 'unknown' });
          }
          throw new Answer({ status: 'committed', replayed: true, ...outcome });
        }
        if (digest === undefined) throw refuse('device-error');

        const today = device(deps.clock);
        const valid = validate(command, today);
        if (valid instanceof Answer) throw valid;
        await checkMonthTotal(driver, valid);

        const id = device(deps.newId);
        const createdAt = device(deps.now);
        const seq = await nextSeq(driver);
        const entry: StoredEntry = { id, seq, ...valid, currency: 'VND', createdAt, revision: 1 };
        await driver.run(
          'INSERT INTO entry (id, seq, kind, amount, currency, categoryCode, localDate, description, createdAt, revision) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [entry.id, entry.seq, entry.kind, entry.amount, entry.currency, entry.categoryCode, entry.localDate, entry.description, entry.createdAt, entry.revision],
        );
        await driver.run(
          'INSERT INTO mutation (operationId, commandType, commandDigest, resultId, committedAt) VALUES (?, ?, ?, ?, ?)',
          [command.operationId, CREATE_ENTRY, digest, entry.id, createdAt],
        );
        return entry;
      }, hooks);

      if (result.status === 'committed') return { status: 'committed', replayed: false, entry: result.value };
      if (result.status === 'unknown') return { status: 'unknown' };
      if (result.error instanceof Answer) return result.error.result;
      return { status: 'not-committed', reason: 'storage-error' };
    },

    async resolveOperation(operationId) {
      try {
        return await jobs.read(async (driver): Promise<ResolveResult> => {
          const receipt = await readReceipt(driver, operationId);
          if (!receipt) return { status: 'not-committed' };
          return { status: 'committed', ...(await readOutcome(driver, String(receipt.resultId))) };
        });
      } catch {
        return { status: 'unknown' };
      }
    },

    async listMonth(month) {
      let rows: Record<string, unknown>[];
      try {
        rows = await jobs.read((driver) =>
          driver.all(
            `SELECT ${ENTRY_COLUMNS} FROM entry WHERE ${MONTH_RANGE} ORDER BY entry.localDate DESC, entry.seq DESC`,
            monthRange(month),
          ),
        );
      } catch {
        return { ok: false, reason: 'storage-error' };
      }
      const entries: StoredEntry[] = [];
      const ids: string[] = [];
      for (const row of rows) {
        const decoded = decodeEntry(row);
        if (decoded.ok) entries.push(decoded.entry);
        else ids.push(decoded.id);
      }
      return ids.length > 0 ? { ok: false, reason: 'stored-value-problem', ids } : { ok: true, entries };
    },

    async monthTotals(month) {
      let rows: TotalRow[];
      try {
        rows = await jobs.read((driver) =>
          driver.all<TotalRow>(
            `SELECT id, kind, ${GUARDED_AMOUNT}, currency, localDate FROM entry WHERE ${MONTH_RANGE} ORDER BY id`,
            monthRange(month),
          ),
        );
      } catch {
        return { ok: false, reason: 'storage-error' };
      }
      const bad = rows.filter((row) => !countable(row)).map((row) => String(row.id));
      if (bad.length > 0) return { ok: false, reason: 'stored-value-problem', ids: bad };
      const totals: Record<string, number> = {};
      for (const kind of ENTRY_KINDS) {
        const ofKind = rows.filter((row) => row.kind === kind);
        const sum = checkedSum(ofKind.map((row) => row.amount as number));
        if (!sum.ok) return { ok: false, reason: 'overflow', ids: ofKind.map((row) => String(row.id)) };
        totals[kind] = sum.value;
      }
      return { ok: true, expense: totals.expense ?? 0, income: totals.income ?? 0 };
    },
  };
}
