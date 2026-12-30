import { checkCategoryForKind, checkEntryKind, type CategoryCode, type EntryKind } from '../shared/rules/entry';
import { parseLocalDate, type LocalDate } from '../shared/rules/localDate';

// Rows are read through a guarded select list: an integer column outside its
// range, or of another type, reads as null in SQL instead of reaching the
// engine's number conversion (node:sqlite throws above 2^53, expo-sqlite loses
// precision). The decoder then turns a row into an entry, or into a problem
// that names the entry ID and carries no number.

const MAX_SAFE = '9007199254740991';

const guarded = (column: string, low: string) =>
  `CASE WHEN typeof(${column}) = 'integer' AND ${column} BETWEEN ${low} AND ${MAX_SAFE} THEN ${column} END AS ${column}`;

/** The select list for entry rows. */
export const ENTRY_COLUMNS = [
  'id',
  guarded('seq', '1'),
  'kind',
  guarded('amount', '1'),
  'currency',
  'categoryCode',
  'localDate',
  'description',
  guarded('createdAt', `-${MAX_SAFE}`),
  guarded('revision', '1'),
].join(', ');

export type StoredEntry = {
  id: string;
  seq: number;
  kind: EntryKind;
  amount: number;
  currency: 'VND';
  categoryCode: CategoryCode;
  localDate: LocalDate;
  description: string;
  createdAt: number;
  revision: number;
};

export type DecodedEntry = { ok: true; entry: StoredEntry } | { ok: false; id: string };

const isPositive = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 1;

export function decodeEntry(row: Record<string, unknown>): DecodedEntry {
  const id = String(row.id);
  const problem: DecodedEntry = { ok: false, id };
  const { seq, amount, currency, localDate, description, createdAt, revision } = row;
  if (!isPositive(seq) || !isPositive(amount) || !isPositive(revision) || !Number.isSafeInteger(createdAt)) {
    return problem;
  }
  if (currency !== 'VND' || typeof description !== 'string' || typeof localDate !== 'string') return problem;
  const kind = checkEntryKind(String(row.kind));
  if (!kind.ok) return problem;
  const category = checkCategoryForKind(kind.value, String(row.categoryCode));
  if (!category.ok) return problem;
  const date = parseLocalDate(localDate);
  if (!date.ok) return problem;
  return {
    ok: true,
    entry: {
      id,
      seq,
      kind: kind.value,
      amount,
      currency,
      categoryCode: category.value,
      localDate: date.value,
      description,
      createdAt: createdAt as number,
      revision,
    },
  };
}
