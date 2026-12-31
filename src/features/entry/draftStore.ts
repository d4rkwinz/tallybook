import type { Language } from '../../shared/rules/language';
import type { LocalDate } from '../../shared/rules/localDate';
import {
  INITIAL_STATE,
  step,
  type Call,
  type DraftEvent,
  type DraftFields,
  type DraftSources,
  type DraftState,
  type Phase,
} from './draftPhases';
import type { EntryPort, EntryResolveResult, EntrySaveResult } from './ports';

// One draft per JavaScript context. The store runs the phase table of
// draftPhases.ts: each press reads the opener state and today at the press,
// steps the table synchronously, and starts the call the table names before
// any await. Results come back through the same table and are applied only to
// the draft that holds their operation ID. A committed result is written to
// the outcome slot, which a mounted shell takes; the store keeps no component.

export const STILL_SAVING_MS = 2_000;
export const STALL_MS = 15_000;

export type DraftTimers = {
  setTimeout(callback: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
};

export type DraftStoreDeps = {
  readonly port: EntryPort;
  /** Throws when the device cannot make an ID; the draft then shows the ID error. */
  readonly newOperationId: () => string;
  readonly readToday: () => LocalDate;
  readonly timers?: DraftTimers;
};

/** A result handed to the store from outside its own calls; it passes the same checks. */
export type DeliveredResult =
  | { readonly call: 'create'; readonly operationId: string; readonly result: EntrySaveResult }
  | { readonly call: 'resolve'; readonly operationId: string; readonly result: EntryResolveResult };

/**
 * Three rules for the shell and the form, which hold no money rule of their own:
 * 1. Call `open()` whenever the form of an open draft is shown: on Add, on "Open it", and on
 *    mount when a remounted App shows a draft. It clears `left`, so a late result shows on the form.
 * 2. Read the opener's state live with `port.getState()` and `subscribe`; `openerAtPress` only
 *    makes the form render again after a press that sent nothing.
 * 3. For a failed opener in `editing`, `refused` and `idError`, the form's one "Try again" calls the
 *    opener's own `retry()`; `tryAgain()` retries the opener only in `retryable`, `notSaved` and `unknown`.
 */
export type DraftStore = {
  getState(): DraftState;
  subscribe(listener: () => void): () => void;
  /** Add pressed, "Open it", or a shown form on mount: a new draft from `none`, else the open draft as it is. */
  open(): void;
  edit(patch: Partial<DraftFields>): void;
  save(language: Language): void;
  tryAgain(): void;
  /** Back, the back arrow or the Ledger tab. */
  leave(): void;
  keepEditing(): void;
  discard(): void;
  /**
   * The calendar opens: reads local today and returns it as the calendar's latest day. With no
   * chosen day in `editing`, `refused` or `idError`, the shown date becomes that day (L5). In
   * `retryable` and `notSaved` a stored command waits with its date, which the form shows, so
   * nothing moves (C6). Outside the phase table: an open is not an edit, so it neither clears a
   * notice nor renews an ID.
   */
  showToday(): LocalDate;
  /** Clears the outcome slot when it holds this operation's outcome. */
  takeOutcome(operationId: string): void;
  /** The store's entry for results. */
  deliver(result: DeliveredResult): void;
};

/** The phases whose shown date the calendar moves to today when no day is chosen (L5, C6). */
const SHOWS_TODAY: readonly Phase[] = ['editing', 'refused', 'idError'];

const defaultTimers: DraftTimers = {
  setTimeout: (callback, ms) => setTimeout(callback, ms),
  clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

export function createDraftStore(deps: DraftStoreDeps): DraftStore {
  const { port } = deps;
  const timers = deps.timers ?? defaultTimers;
  const sources: DraftSources = { newOperationId: deps.newOperationId, readToday: deps.readToday };
  const listeners = new Set<() => void>();
  let state: DraftState = INITIAL_STATE;
  // The guard of Save, Try again and a resolve: set before any await, cleared when the call settles.
  let guard = false;
  let pendingTimers: unknown[] = [];

  function notify(): void {
    for (const listener of [...listeners]) {
      listener();
    }
  }

  function stopTimers(): void {
    for (const handle of pendingTimers) {
      timers.clearTimeout(handle);
    }
    pendingTimers = [];
  }

  function startTimers(operationId: string): void {
    stopTimers();
    pendingTimers = [
      timers.setTimeout(() => dispatch({ type: 'timer', operationId, which: 'slow' }), STILL_SAVING_MS),
      timers.setTimeout(() => dispatch({ type: 'timer', operationId, which: 'stall' }), STALL_MS),
    ];
  }

  function dispatch(event: DraftEvent): void {
    const before = state;
    const next = step(before, event, sources);
    state = next.state;
    if (state.inFlight === null) {
      guard = false;
      if (before.inFlight !== null) stopTimers();
    } else if (before.inFlight === null) {
      // A press started a call: the 2 s and 15 s count from the press.
      startTimers(state.inFlight.operationId);
    }
    if (next.call !== null) {
      guard = true;
      run(next.call);
    }
    if (state !== before) notify();
  }

  /** Starts the call now, in the same turn as the press; its answer comes back as an event. */
  function run(call: Call): void {
    switch (call.call) {
      case 'create': {
        const { operationId } = call.command;
        settle(
          () => port.repository.createEntry(call.command),
          (result) => ({ type: 'created', operationId, result }),
          () => ({ type: 'created', operationId, result: { status: 'unknown' } }),
        );
        return;
      }
      case 'resolve': {
        const { operationId } = call;
        settle(
          () => port.repository.resolveOperation(operationId),
          (result) => ({ type: 'resolved', operationId, result }),
          () => ({ type: 'resolved', operationId, result: { status: 'unknown' } }),
        );
        return;
      }
      case 'retry': {
        const { operationId } = call;
        // A retry() that rejects counts as an opener that did not become ready.
        settle(
          () => port.retry(),
          () => {
            const opener = port.getState().status;
            return { type: 'reopened', operationId, ready: opener === 'ready', opener };
          },
          () => ({ type: 'reopened', operationId, ready: false, opener: port.getState().status }),
        );
        return;
      }
    }
  }

  /** A rejected promise, or a call that throws before it returns one, gives `onReject`. */
  function settle<T>(start: () => Promise<T>, onResolve: (value: T) => DraftEvent, onReject: () => DraftEvent): void {
    let promise: Promise<T>;
    try {
      promise = start();
    } catch {
      promise = Promise.reject(new Error('the call threw before it returned a promise'));
    }
    promise.then(
      (value) => dispatch(onResolve(value)),
      () => dispatch(onReject()),
    );
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    open: () => dispatch({ type: 'open' }),
    edit: (patch) => dispatch({ type: 'edit', patch }),
    save(language) {
      if (guard) return;
      dispatch({ type: 'save', opener: port.getState().status, language });
    },
    tryAgain() {
      if (guard) return;
      dispatch({ type: 'tryAgain', opener: port.getState().status });
    },
    showToday() {
      const today = deps.readToday();
      if (state.fields.chosenDate === undefined && SHOWS_TODAY.includes(state.phase) && state.shownDate !== today) {
        state = { ...state, shownDate: today };
        notify();
      }
      return today;
    },
    leave: () => dispatch({ type: 'leave' }),
    keepEditing: () => dispatch({ type: 'keepEditing' }),
    discard: () => dispatch({ type: 'discard' }),
    takeOutcome(operationId) {
      if (state.outcome !== null && state.outcome.operationId === operationId) {
        state = { ...state, outcome: null };
        notify();
      }
    },
    deliver(result) {
      dispatch(
        result.call === 'create'
          ? { type: 'created', operationId: result.operationId, result: result.result }
          : { type: 'resolved', operationId: result.operationId, result: result.result },
      );
    },
  };
}
