import type { Outcome } from '../features/entry/draftPhases';
import type { EntryKind } from '../shared/rules/entry';
import { monthOf } from '../shared/rules/localDate';
import type { LocalDate, LocalMonth } from '../shared/rules/localDate';

// The shell's small navigation state, without a navigation library (lead
// default 6). Nothing here is stored. The notice "Đã lưu." has no timer: it is
// cleared by opening Add, by a banner of another save and by a month change.

export type Tab = 'ledger' | 'add';

export type Navigation = {
  readonly tab: Tab;
  /** null shows the month of local today and follows it across midnight. */
  readonly ledgerMonth: LocalMonth | null;
  readonly kind: EntryKind;
  readonly notice: Outcome['notice'] | null;
  /** A new value makes the Ledger read its month again. */
  readonly refresh: number;
};

export const INITIAL_NAVIGATION: Navigation = { tab: 'ledger', ledgerMonth: null, kind: 'expense', notice: null, refresh: 0 };

/** A committed save: the Ledger of the entry's month on its kind, read again, with its notice. */
export function showOutcome(nav: Navigation, outcome: Outcome, today: LocalDate): Navigation {
  return {
    tab: 'ledger',
    ledgerMonth: outcome.month === monthOf(today) ? null : outcome.month,
    kind: outcome.kind,
    notice: outcome.notice,
    refresh: nav.refresh + 1,
  };
}

export function showAdd(nav: Navigation): Navigation {
  return { ...nav, tab: 'add', notice: null };
}

export function showLedger(nav: Navigation): Navigation {
  return nav.tab === 'ledger' ? nav : { ...nav, tab: 'ledger' };
}

export function backToCurrentMonth(nav: Navigation): Navigation {
  return { ...nav, ledgerMonth: null, notice: null };
}

export function clearNotice(nav: Navigation): Navigation {
  return nav.notice === null ? nav : { ...nav, notice: null };
}

export function setKind(nav: Navigation, kind: EntryKind): Navigation {
  return { ...nav, kind };
}
