import { render } from '@testing-library/react-native';
import { useState } from 'react';

import type { EntryKind } from '../../../shared/rules/entry';
import type { Language } from '../../../shared/rules/language';
import type { LocalDate, LocalMonth } from '../../../shared/rules/localDate';
import { LedgerScreen } from '../LedgerScreen';
import type { LedgerEntry, LedgerMonthList, LedgerMonthTotals, LedgerOpenerState, LedgerPort } from '../ports';

// A scriptable port for the Ledger's tests: its state is set by the test, a
// listener can be called with any argument, and each read either answers from
// the month's data at once or is held until the test settles it.

export type Read<T> = { readonly month: LocalMonth; settle(result: T): void; fail(error: unknown): void };

export type FakePort = {
  readonly port: LedgerPort;
  /** Sets the state and calls every listener, with `argument` if given. */
  setState(next: LedgerOpenerState, argument?: unknown): void;
  readonly lists: Read<LedgerMonthList>[];
  readonly totals: Read<LedgerMonthTotals>[];
  readonly retry: jest.Mock;
  /** Writes the Ledger must never send. */
  readonly writes: jest.Mock;
  /** The order of calls, as 'list <month>' and 'totals <month>'. */
  readonly calls: string[];
};

export type FakePortOptions = {
  readonly state?: LedgerOpenerState;
  /** Answers each read at once; without it every read is held. */
  readonly data?: (month: LocalMonth) => { list: LedgerMonthList; totals: LedgerMonthTotals };
  /** Runs inside subscribe(), before it returns. */
  readonly onSubscribe?: (fake: FakePort) => void;
};

export function fakePort(options: FakePortOptions = {}): FakePort {
  let state: LedgerOpenerState = options.state ?? { status: 'ready' };
  const listeners = new Set<(state: LedgerOpenerState) => void>();
  const lists: Read<LedgerMonthList>[] = [];
  const totals: Read<LedgerMonthTotals>[] = [];
  const calls: string[] = [];
  const writes = jest.fn();
  const retry = jest.fn(async () => undefined);

  function read<T>(month: LocalMonth, into: Read<T>[], answer: (() => T) | undefined): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      into.push({ month, settle: resolve, fail: reject });
      if (answer !== undefined) resolve(answer());
    });
  }

  const fake: FakePort = {
    port: {
      getState: () => state,
      subscribe(listener) {
        // The change happens before the listener is added, so it is not notified:
        // only a getState() after subscribe() returns can see it.
        options.onSubscribe?.(fake);
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
      retry,
      repository: {
        listMonth(month) {
          calls.push(`list ${month}`);
          return read(month, lists, options.data && (() => options.data!(month).list));
        },
        monthTotals(month) {
          calls.push(`totals ${month}`);
          return read(month, totals, options.data && (() => options.data!(month).totals));
        },
        createEntry: writes,
      } as LedgerPort['repository'],
    },
    setState(next, argument = next) {
      state = next;
      for (const listener of [...listeners]) listener(argument as LedgerOpenerState);
    },
    lists,
    totals,
    retry,
    writes,
    calls,
  };
  return fake;
}

export const day = (text: string) => text as LocalDate;
export const monthKey = (text: string) => text as LocalMonth;

let nextSeq = 1;

export function entry(
  localDate: string,
  kind: EntryKind,
  amount: number,
  categoryCode: LedgerEntry['categoryCode'],
  description = '',
  extra: Partial<LedgerEntry> = {},
): LedgerEntry {
  const seq = extra.seq ?? nextSeq++;
  return { id: extra.id ?? `e-${seq}`, seq, kind, amount, categoryCode, localDate: day(localDate), description, ...extra };
}

/** Rows in storage order (newest date, then newest seq) and their totals. */
export function monthOf(entries: readonly LedgerEntry[]): { list: LedgerMonthList; totals: LedgerMonthTotals } {
  const ordered = [...entries].sort((a, b) => (a.localDate === b.localDate ? b.seq - a.seq : a.localDate < b.localDate ? 1 : -1));
  const sum = (kind: EntryKind) => entries.filter((row) => row.kind === kind).reduce((total, row) => total + row.amount, 0);
  return { list: { ok: true, entries: ordered }, totals: { ok: true, expense: sum('expense'), income: sum('income') } };
}

/** F1: income 900,000 on May 18, Food 45,000 on May 19, Household 125,000 on May 20 (2027). */
export function f1(): LedgerEntry[] {
  return [
    entry('2027-05-18', 'income', 900000, 'income', 'Lương', { id: 'f1-income', seq: 1 }),
    entry('2027-05-19', 'expense', 45000, 'food', 'Phở', { id: 'f1-food', seq: 2 }),
    entry('2027-05-20', 'expense', 125000, 'household', 'Điện nước', { id: 'f1-household', seq: 3 }),
  ];
}

export type LedgerProps = {
  readonly port: LedgerPort;
  readonly month?: LocalMonth;
  readonly today?: LocalDate;
  readonly language?: Language;
  readonly kind?: EntryKind;
};

/** The screen with its kind held in state, as the App holds it. */
export function Ledger({ port, month = monthKey('2027-05'), today = day('2027-05-21'), language = 'vi', kind = 'expense' }: LedgerProps) {
  const [shown, setShown] = useState<EntryKind>(kind);
  return <LedgerScreen port={port} month={month} today={today} language={language} kind={shown} onKindChange={setShown} />;
}

export function renderLedger(props: LedgerProps) {
  return render(<Ledger {...props} />);
}
