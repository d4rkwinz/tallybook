import { useCallback, useEffect, useRef, useState } from 'react';

import type { LocalMonth } from '../../shared/rules/localDate';
import type {
  LedgerEntry,
  LedgerMonthList,
  LedgerMonthTotals,
  LedgerOpenerState,
  LedgerPort,
  LedgerReadReason,
} from './ports';

// The Ledger's view model. It follows the opener with getState(), read again on
// every notification and once more after subscribing, and never trusts the
// state passed to a listener. In ready it reads the shown month's rows and
// totals in the same tick and publishes them together as one snapshot. A
// snapshot is shown only while its read key is current: the key changes with
// the month, with each entry into ready and with each read retry, so a late
// result, a result from before the opener left ready and a result for another
// month are all dropped. A change of `refresh` reads the same month again
// without changing the key, so what the month shows stays until the new reads
// settle and their outcome replaces it; a newer read drops an older one. A read
// of the shown month that has not settled STALL_MS after it started is flagged
// as stalled until it settles or is dropped; its timer is cleared with it.

/** How long a read of the shown month may run before the Ledger advises a way out. */
export const STALL_MS = 15_000;

export type LedgerTotals = { readonly expense: number; readonly income: number };

export type LedgerView =
  | { readonly status: 'opening' }
  | { readonly status: 'failed'; readonly retry: () => void }
  | { readonly status: 'too-new' }
  | { readonly status: 'closed' }
  | { readonly status: 'reading' }
  | { readonly status: 'read-error'; readonly retry: () => void }
  | { readonly status: 'stored-value-problem'; readonly ids: readonly string[] }
  | { readonly status: 'overflow' }
  | { readonly status: 'month'; readonly entries: readonly LedgerEntry[]; readonly totals: LedgerTotals };

type ReadOutcome =
  | { readonly status: 'read-error' }
  | { readonly status: 'stored-value-problem'; readonly ids: readonly string[] }
  | { readonly status: 'overflow' }
  | { readonly status: 'month'; readonly entries: readonly LedgerEntry[]; readonly totals: LedgerTotals };

type Problem = { readonly reason: string; readonly ids?: readonly string[] };

/** What each known reason shows; the type checker asks for a new reason here. */
const REASON_OUTCOME: Readonly<Record<LedgerReadReason, (ids: readonly string[]) => ReadOutcome>> = {
  'storage-error': () => ({ status: 'read-error' }),
  'stored-value-problem': (ids) => ({ status: 'stored-value-problem', ids }),
  overflow: () => ({ status: 'overflow' }),
};

function outcomeOf(problem: Problem): ReadOutcome {
  const known = Object.prototype.hasOwnProperty.call(REASON_OUTCOME, problem.reason);
  if (!known) {
    // A reason this code does not know is a read error with a retry, never an empty month.
    return { status: 'read-error' };
  }
  const ids = Array.isArray(problem.ids) ? problem.ids.map(String) : [];
  return REASON_OUTCOME[problem.reason as LedgerReadReason](ids);
}

const RANK: Readonly<Record<ReadOutcome['status'], number>> = {
  'read-error': 0,
  'stored-value-problem': 1,
  overflow: 2,
  month: 3,
};

/** One outcome for both reads: a read error first, then a stored value problem (with every ID), then an overflow. */
export function combineReads(list: LedgerMonthList, totals: LedgerMonthTotals): ReadOutcome {
  const problems: ReadOutcome[] = [];
  if (!list.ok) problems.push(outcomeOf(list));
  if (!totals.ok) problems.push(outcomeOf(totals));
  if (problems.length === 0 && list.ok && totals.ok) {
    return { status: 'month', entries: list.entries, totals: { expense: totals.expense, income: totals.income } };
  }
  const first = [...problems].sort((a, b) => RANK[a.status] - RANK[b.status])[0];
  if (first.status === 'stored-value-problem') {
    const ids = problems.flatMap((problem) => (problem.status === 'stored-value-problem' ? problem.ids : []));
    return { status: 'stored-value-problem', ids: [...new Set(ids)] };
  }
  return first;
}

const READ_FAILED = { ok: false, reason: 'storage-error' } as const;

/** A read that rejects or throws counts as a storage error. */
function settledRead<T>(read: () => Promise<T>): Promise<T | typeof READ_FAILED> {
  try {
    return read().catch(() => READ_FAILED);
  } catch {
    return Promise.resolve(READ_FAILED);
  }
}

function sameState(a: LedgerOpenerState, b: LedgerOpenerState): boolean {
  if (a.status !== b.status) return false;
  if (a.status === 'too-new' && b.status === 'too-new') return a.version === b.version;
  if (a.status === 'failed' && b.status === 'failed') return a.error === b.error;
  return true;
}

type Tracked = { readonly opener: LedgerOpenerState; readonly entries: number };

/** The view and whether the current read of the shown month has stalled. */
export type LedgerMonthState = { readonly view: LedgerView; readonly stalled: boolean };

export function useLedgerMonth(port: LedgerPort, month: LocalMonth, refresh = 0): LedgerMonthState {
  const [tracked, setTracked] = useState<Tracked>(() => ({ opener: port.getState(), entries: 0 }));
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<{ key: string; outcome: ReadOutcome } | null>(null);
  // The read (key and refresh) whose stall timer fired; it counts only while it is the current read.
  const [stalledRead, setStalledRead] = useState<string | null>(null);
  const retryPending = useRef(false);

  useEffect(() => {
    const follow = () => {
      const next = port.getState();
      setTracked((previous) => {
        if (sameState(previous.opener, next)) return previous;
        retryPending.current = false;
        const entered = next.status === 'ready' && previous.opener.status !== 'ready';
        return { opener: next, entries: entered ? previous.entries + 1 : previous.entries };
      });
    };
    const unsubscribe = port.subscribe(() => follow());
    follow();
    return unsubscribe;
  }, [port]);

  const ready = tracked.opener.status === 'ready';
  const key = ready ? `${month}|${tracked.entries}|${attempt}` : null;
  // refresh is not part of the key, so a refresh keeps the snapshot of the key.
  const read = key === null ? null : `${key}#${refresh}`;

  useEffect(() => {
    if (key === null || read === null) return undefined;
    // The cleanup drops this read: a newer read, a new key, the opener leaving ready or an unmount.
    let current = true;
    setStalledRead(null);
    // A snapshot of another key never comes back: a month shown before and
    // shown again with a new refresh shows reading, not its old total.
    setSnapshot((shown) => (shown !== null && shown.key !== key ? null : shown));
    const list = settledRead(() => port.repository.listMonth(month));
    const totals = settledRead(() => port.repository.monthTotals(month));
    const stall = setTimeout(() => {
      if (current) setStalledRead(read);
    }, STALL_MS);
    void Promise.all([list, totals]).then(([listResult, totalsResult]) => {
      clearTimeout(stall);
      if (!current) return;
      setSnapshot({ key, outcome: combineReads(listResult, totalsResult) });
      setStalledRead(null);
    });
    return () => {
      current = false;
      clearTimeout(stall);
    };
  }, [key, read, month, port]);

  const retryOpen = useCallback(() => {
    if (retryPending.current) return;
    retryPending.current = true;
    void port.retry().catch(() => undefined);
  }, [port]);

  const retryRead = useCallback(() => {
    setAttempt((value) => value + 1);
  }, []);

  const view = viewOf(tracked.opener, snapshot, key, retryOpen, retryRead);
  return { view, stalled: read !== null && stalledRead === read };
}

function viewOf(
  opener: LedgerOpenerState,
  snapshot: { readonly key: string; readonly outcome: ReadOutcome } | null,
  key: string | null,
  retryOpen: () => void,
  retryRead: () => void,
): LedgerView {
  switch (opener.status) {
    case 'opening':
      return { status: 'opening' };
    case 'failed':
      return { status: 'failed', retry: retryOpen };
    case 'too-new':
      return { status: 'too-new' };
    case 'closed':
      return { status: 'closed' };
    case 'ready':
      break;
    default:
      return { status: 'closed' };
  }
  if (snapshot === null || snapshot.key !== key) {
    return { status: 'reading' };
  }
  const { outcome } = snapshot;
  return outcome.status === 'read-error' ? { status: 'read-error', retry: retryRead } : outcome;
}
