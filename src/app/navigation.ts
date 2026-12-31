import type { Outcome } from '../features/entry/draftPhases';
import type { EntryKind } from '../shared/rules/entry';
import { compareLocalMonths, monthOf, nextMonth, previousMonth } from '../shared/rules/localDate';
import type { LocalDate, LocalMonth } from '../shared/rules/localDate';

// The shell's small navigation state, without a navigation library (lead
// default 6). Nothing here is stored. The notice "Đã lưu." has no timer: it is
// cleared by opening Add, by a banner of another save and by a month change.
// Every month limit goes through pastOrNull, the one place of that rule.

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

/** The first month the date rules allow; "Tháng trước" stops there. */
export const FIRST_MONTH = '0001-01' as LocalMonth;

/**
 * The month limit: `month` when it is before `current`, else null (also for a
 * null month). The whole YYYY-MM key is compared, year first.
 */
export function pastOrNull(month: LocalMonth | null, current: LocalMonth): LocalMonth | null {
  return month !== null && compareLocalMonths(month, current) < 0 ? month : null;
}

/** The month the Ledger shows: the held month while it is past, else the current one. */
export function shownMonth(nav: Navigation, current: LocalMonth): LocalMonth {
  return pastOrNull(nav.ledgerMonth, current) ?? current;
}

/** One month back, clearing the notice; unchanged on the first month, so previousMonth never throws. */
export function showPreviousMonth(nav: Navigation, current: LocalMonth): Navigation {
  const shown = shownMonth(nav, current);
  if (shown === FIRST_MONTH) return nav;
  return { ...nav, ledgerMonth: previousMonth(shown), notice: null };
}

/** One month forward, clearing the notice, to null on the current month; unchanged on the current month. */
export function showNextMonth(nav: Navigation, current: LocalMonth): Navigation {
  const shown = shownMonth(nav, current);
  if (pastOrNull(shown, current) === null) return nav;
  return { ...nav, ledgerMonth: pastOrNull(nextMonth(shown), current), notice: null };
}

/**
 * Lets go of a held month that is after the current one (local today moved
 * back). The shown month changes then, from the held month to the current one,
 * so the notice is cleared; in every other case nav is returned unchanged. A
 * held month equal to the current one stays held: it may be the month of an
 * outcome taken while the rendered today was behind readToday().
 */
export function followCurrentMonth(nav: Navigation, current: LocalMonth): Navigation {
  return nav.ledgerMonth !== null && pastOrNull(current, nav.ledgerMonth) !== null
    ? { ...nav, ledgerMonth: null, notice: null }
    : nav;
}

/** A committed save: the Ledger of the entry's month on its kind, read again, with its notice. */
export function showOutcome(nav: Navigation, outcome: Outcome, today: LocalDate): Navigation {
  return {
    tab: 'ledger',
    ledgerMonth: pastOrNull(outcome.month, monthOf(today)),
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
