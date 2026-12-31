import { checkedSum } from '../../shared/rules/checkedMath';
import type { EntryKind } from '../../shared/rules/entry';
import type { LocalDate } from '../../shared/rules/localDate';
import type { LedgerEntry } from './ports';

export type DayGroup = {
  readonly date: LocalDate;
  readonly rows: readonly LedgerEntry[];
  /** The checked sum of the rows, or null when it is not a safe integer. */
  readonly sum: number | null;
};

function newestFirst(a: LedgerEntry, b: LedgerEntry): number {
  if (a.localDate !== b.localDate) {
    return a.localDate < b.localDate ? 1 : -1;
  }
  return b.seq - a.seq;
}

/**
 * The rows of one kind by day, newest date first and newest seq first within a
 * day, as storage orders them. Rows are filtered by kind before they are
 * grouped, so a day's sum holds only the shown kind.
 */
export function groupByDay(entries: readonly LedgerEntry[], kind: EntryKind): DayGroup[] {
  const shown = entries.filter((entry) => entry.kind === kind).sort(newestFirst);
  const groups: { date: LocalDate; rows: LedgerEntry[] }[] = [];
  for (const entry of shown) {
    const last = groups[groups.length - 1];
    if (last !== undefined && last.date === entry.localDate) {
      last.rows.push(entry);
    } else {
      groups.push({ date: entry.localDate, rows: [entry] });
    }
  }
  return groups.map(({ date, rows }) => {
    const sum = checkedSum(rows.map((row) => row.amount));
    return { date, rows, sum: sum.ok ? sum.value : null };
  });
}
