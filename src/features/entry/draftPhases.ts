import { parseAmount, type AmountError } from '../../shared/rules/amount';
import { checkCategoryForKind, checkDescription, type CategoryCode, type EntryKind } from '../../shared/rules/entry';
import type { Language } from '../../shared/rules/language';
import { isFutureDate, monthOf, type LocalDate, type LocalMonth } from '../../shared/rules/localDate';
import type {
  EntryCommand,
  EntryOpenerStatus,
  EntryRecord,
  EntryRefusal,
  EntryResolveResult,
  EntryRetryableReason,
  EntrySaveResult,
} from './ports';

// The draft's phase by event, as one pure function: the table "Phase by event"
// of the record-entry-form design. It reads no clock and no storage; the store
// passes the opener state at the press, the source of today (read at a first
// edit, at Save and at a `future` answer) and the ID source, which this function
// calls only where the table makes an ID. The store runs the call it returns.

export const PHASES = [
  'none',
  'editing',
  'refused',
  'retryable',
  'reopening',
  'saving',
  'unknown',
  'resolving',
  'reused',
  'notSaved',
  'idError',
] as const;

export type Phase = (typeof PHASES)[number];

/** Phases with an unsettled operation: no edit, Discard or second press acts. */
export const LOCKED_PHASES: readonly Phase[] = ['reopening', 'saving', 'unknown', 'resolving', 'reused'];

export type ExpenseCategory = Exclude<CategoryCode, 'income'>;

export type DraftFields = {
  readonly kind: EntryKind;
  /** The amount as typed; parsed only at the press of Save. */
  readonly amount: string;
  /** The expense category; an income always sends `income`. */
  readonly category: ExpenseCategory;
  readonly note: string;
  /**
   * The day chosen in the calendar; absent until a day is chosen. Save sends it in
   * place of the shown date, and a draft that ends takes it with it.
   */
  readonly chosenDate?: LocalDate;
};

export const DEFAULT_FIELDS: DraftFields = { kind: 'expense', amount: '', category: 'food', note: '' };

export type NoteError = 'too-long' | 'lone-surrogate';

/** What the form shows for the draft, besides the opener state. */
export type DraftNotice =
  /** `date: 'future-chosen'`: the chosen day is after local today at the press (L6). */
  | { readonly kind: 'fields'; readonly amount?: AmountError; readonly note?: NoteError; readonly date?: 'future-chosen' }
  | { readonly kind: 'refusal'; readonly reason: EntryRefusal; readonly ids?: readonly string[] }
  /** A storage or device error, or a resolve that answered not-committed (no reason). */
  | { readonly kind: 'retryable'; readonly reason?: EntryRetryableReason }
  | { readonly kind: 'unknown' };

export type Outcome = {
  readonly month: LocalMonth;
  readonly kind: EntryKind;
  /** `saved` shows "Đã lưu."; `earlier` the earlier-version notice with its second sentence. */
  readonly notice: 'saved' | 'earlier';
  readonly operationId: string;
};

export type Call =
  | { readonly call: 'create'; readonly command: EntryCommand }
  | { readonly call: 'resolve'; readonly operationId: string }
  | { readonly call: 'retry'; readonly operationId: string };

export type InFlight = { readonly call: Call['call']; readonly operationId: string };

export type DraftState = {
  readonly phase: Phase;
  readonly fields: DraftFields;
  /**
   * The date the form shows once a field was edited; null while it follows local today. It is
   * the date of the command that Save sends, and in a locked phase the date of the command in flight.
   */
  readonly shownDate: LocalDate | null;
  readonly operationId: string | null;
  /** The last command sent; a retry sends it again unchanged. */
  readonly command: EntryCommand | null;
  /** After a definite not-committed: the next command gets a new ID at the first edit or Save. */
  readonly renew: boolean;
  /** The call that has not settled yet; its result is applied only when call and ID match. */
  readonly inFlight: InFlight | null;
  /** The phase a draft in `notSaved` opens as. */
  readonly lateAs: 'refused' | 'retryable' | null;
  /** The person left the form while the draft stayed. */
  readonly left: boolean;
  /** The discard question is open. */
  readonly dialog: boolean;
  readonly notice: DraftNotice | null;
  /**
   * The opener state read at the last press that sent nothing because of it. It only makes the
   * form render again: the form takes the opener message and its disabled state from the live
   * `port.getState()`, never from this value. The next edit clears it.
   */
  readonly openerAtPress: Exclude<EntryOpenerStatus, 'ready'> | null;
  /** createEntry answered operation-reused for this ID: any committed resolve is another command's entry. */
  readonly reusedId: boolean;
  /** Unknown results in a row and storage or device errors in a row; the second shows the restart advice. */
  readonly unknownInARow: number;
  readonly retryableInARow: number;
  /** 2 s and 15 s without a result. */
  readonly slow: boolean;
  readonly stall: boolean;
  /** Written on committed, kept after the draft ends until a shell takes it. */
  readonly outcome: Outcome | null;
};

export const INITIAL_STATE: DraftState = {
  phase: 'none',
  fields: DEFAULT_FIELDS,
  shownDate: null,
  operationId: null,
  command: null,
  renew: false,
  inFlight: null,
  lateAs: null,
  left: false,
  dialog: false,
  notice: null,
  openerAtPress: null,
  reusedId: false,
  unknownInARow: 0,
  retryableInARow: 0,
  slow: false,
  stall: false,
  outcome: null,
};

export type DraftEvent =
  | { readonly type: 'open' }
  | { readonly type: 'edit'; readonly patch: Partial<DraftFields> }
  | { readonly type: 'save'; readonly opener: EntryOpenerStatus; readonly language: Language }
  | { readonly type: 'tryAgain'; readonly opener: EntryOpenerStatus }
  | { readonly type: 'created'; readonly operationId: string; readonly result: EntrySaveResult }
  | { readonly type: 'resolved'; readonly operationId: string; readonly result: EntryResolveResult }
  | { readonly type: 'reopened'; readonly operationId: string; readonly ready: boolean; readonly opener: EntryOpenerStatus }
  | { readonly type: 'timer'; readonly operationId: string; readonly which: 'slow' | 'stall' }
  | { readonly type: 'leave' }
  | { readonly type: 'keepEditing' }
  | { readonly type: 'discard' };

/**
 * The events of the table by name, for the completeness test: each needs an
 * expectation in every phase. Results are named by what they answer; the store
 * delivers them as `created`, `resolved` or `reopened`.
 */
export const TABLE_EVENTS = [
  'open',
  'edit',
  'save',
  'tryAgain',
  'committed',
  'resolveCommittedOther',
  'committedNoEntry',
  'refusal',
  'retryableError',
  'operationReused',
  'resolveNotCommitted',
  'unknown',
  'timer2s',
  'timer15s',
  'leave',
  'discard',
  'otherOperationId',
  'keepEditing',
  'reopenReady',
  'reopenFailed',
] as const;

export type TableEvent = (typeof TABLE_EVENTS)[number];

export type DraftSources = {
  /** Throws when the device cannot make an ID. */
  readonly newOperationId: () => string;
  readonly readToday: () => LocalDate;
};

export type Step = { readonly state: DraftState; readonly call: Call | null };

// Messages -------------------------------------------------------------------

export type MessageKey =
  | 'amountEmpty'
  | 'amountSign'
  | 'amountExponent'
  | 'amountFraction'
  | 'amountMalformed'
  | 'amountZero'
  | 'amountTooLarge'
  | 'dateFuture'
  | 'noteTooLong'
  | 'noteLoneSurrogate'
  | 'overflow'
  | 'storedValueProblem'
  | 'cannotBeSaved'
  | 'earlierVersion'
  | 'notSaved';

export type MessageTarget = 'amount' | 'note' | 'form';

export type ReasonMessage = { readonly key: MessageKey; readonly target: MessageTarget };

/** Amount errors of the check at the press; all of them show under the amount field. */
export const AMOUNT_MESSAGES: Readonly<Record<AmountError, MessageKey>> = {
  empty: 'amountEmpty',
  sign: 'amountSign',
  exponent: 'amountExponent',
  fraction: 'amountFraction',
  malformed: 'amountMalformed',
  zero: 'amountZero',
  'too-large': 'amountTooLarge',
};

export const NOTE_MESSAGES: Readonly<Record<NoteError, MessageKey>> = {
  'too-long': 'noteTooLong',
  'lone-surrogate': 'noteLoneSurrogate',
};

/**
 * The one exhaustive map over the reasons createEntry can give. A reason added
 * to the port without a row here fails the type check. `malformed` is a date
 * reason here: an amount from storage can only be not-safe-integer, negative,
 * zero or too-large.
 */
export const REASON_MESSAGES: Readonly<Record<EntryRefusal | EntryRetryableReason, ReasonMessage>> = {
  'operation-reused': { key: 'earlierVersion', target: 'form' },
  overflow: { key: 'overflow', target: 'form' },
  'stored-value-problem': { key: 'storedValueProblem', target: 'form' },
  'not-safe-integer': { key: 'cannotBeSaved', target: 'form' },
  negative: { key: 'cannotBeSaved', target: 'form' },
  zero: { key: 'amountZero', target: 'amount' },
  'too-large': { key: 'amountTooLarge', target: 'amount' },
  malformed: { key: 'cannotBeSaved', target: 'form' },
  'invalid-date': { key: 'cannotBeSaved', target: 'form' },
  future: { key: 'dateFuture', target: 'form' },
  'unknown-kind': { key: 'cannotBeSaved', target: 'form' },
  'unknown-category': { key: 'cannotBeSaved', target: 'form' },
  'category-kind-mismatch': { key: 'cannotBeSaved', target: 'form' },
  'too-long': { key: 'noteTooLong', target: 'note' },
  'lone-surrogate': { key: 'noteLoneSurrogate', target: 'note' },
  'storage-error': { key: 'notSaved', target: 'form' },
  'device-error': { key: 'notSaved', target: 'form' },
};

// Helpers --------------------------------------------------------------------

const RETRYABLE_REASONS: readonly string[] = ['storage-error', 'device-error'] satisfies EntryRetryableReason[];

function isRetryable(reason: EntryRefusal | EntryRetryableReason): reason is EntryRetryableReason {
  return RETRYABLE_REASONS.includes(reason);
}

export function isLocked(phase: Phase): boolean {
  return LOCKED_PHASES.includes(phase);
}

export function isTyped(fields: DraftFields): boolean {
  return (
    fields.kind !== DEFAULT_FIELDS.kind ||
    fields.amount !== DEFAULT_FIELDS.amount ||
    fields.category !== DEFAULT_FIELDS.category ||
    fields.note !== DEFAULT_FIELDS.note ||
    fields.chosenDate !== undefined
  );
}

function makeId(sources: DraftSources): string | null {
  try {
    return sources.newOperationId();
  } catch {
    return null;
  }
}

const nothing = (state: DraftState): Step => ({ state, call: null });

/** The draft ends; the outcome slot is the only thing that survives it. */
function ended(state: DraftState, outcome: Outcome | null): Step {
  return { state: { ...INITIAL_STATE, outcome: outcome ?? state.outcome }, call: null };
}

/** A call settled: the guard and the 2 s and 15 s notices go with it. */
function settled(state: DraftState): DraftState {
  return { ...state, inFlight: null, slow: false, stall: false };
}

function notesEqual(a: string, b: string): boolean {
  return a.normalize('NFC') === b.normalize('NFC');
}

/** Answer a: only an entry equal to the stored command in the five fields is this draft's entry. */
export function entryMatchesCommand(entry: EntryRecord, command: EntryCommand): boolean {
  return (
    entry.amount === command.amount &&
    entry.kind === command.kind &&
    entry.categoryCode === command.categoryCode &&
    entry.localDate === command.localDate &&
    notesEqual(entry.description, command.description)
  );
}

function check(fields: DraftFields, language: Language): { ok: true; amount: number; categoryCode: CategoryCode } | { ok: false; notice: DraftNotice } {
  const amount = parseAmount(fields.amount, language);
  const note = checkDescription(fields.note);
  const category = checkCategoryForKind(fields.kind, fields.kind === 'income' ? 'income' : fields.category);
  if (!amount.ok || !note.ok) {
    return {
      ok: false,
      notice: {
        kind: 'fields',
        ...(amount.ok ? {} : { amount: amount.reason }),
        ...(note.ok ? {} : { note: note.reason }),
      },
    };
  }
  if (!category.ok) {
    return { ok: false, notice: { kind: 'refusal', reason: category.reason } };
  }
  return { ok: true, amount: amount.value, categoryCode: category.value };
}

/** A definite not-committed: the draft unlocks, or waits in notSaved when the person has left. */
function definite(state: DraftState, as: 'refused' | 'retryable', patch: Partial<DraftState>): Step {
  const base = { ...settled(state), renew: true, ...patch };
  return state.left
    ? { state: { ...base, phase: 'notSaved', lateAs: as }, call: null }
    : { state: { ...base, phase: as }, call: null };
}

function committed(state: DraftState, operationId: string, entry: EntryRecord | null, notice: Outcome['notice']): Step {
  const command = state.command;
  const date = entry?.localDate ?? command?.localDate;
  const kind = entry?.kind ?? command?.kind;
  if (date === undefined || kind === undefined) {
    // Unreachable: a call is in flight only with a stored command.
    return ended(state, null);
  }
  return ended(state, { month: monthOf(date), kind, notice, operationId });
}

// Events ---------------------------------------------------------------------

function open(state: DraftState, sources: DraftSources): Step {
  switch (state.phase) {
    case 'none': {
      const id = makeId(sources);
      return nothing({
        ...INITIAL_STATE,
        outcome: state.outcome,
        phase: id === null ? 'idError' : 'editing',
        operationId: id,
      });
    }
    case 'notSaved':
      return nothing({ ...state, phase: state.lateAs ?? 'retryable', lateAs: null, left: false });
    case 'idError':
      return retryId({ ...state, left: false }, sources);
    default:
      // A draft is open: its fields, ID and phase stay; the person sees it again.
      return nothing(state.left ? { ...state, left: false } : state);
  }
}

function retryId(state: DraftState, sources: DraftSources): Step {
  const id = makeId(sources);
  if (id === null) {
    return nothing(state);
  }
  return nothing({ ...state, phase: 'editing', operationId: id, renew: false, command: null, notice: null, reusedId: false });
}

function edit(state: DraftState, patch: Partial<DraftFields>, sources: DraftSources): Step {
  const fields = { ...state.fields, ...patch };
  // The shown date stops following local today at the first edit.
  const pin = () => state.shownDate ?? sources.readToday();
  switch (state.phase) {
    case 'editing':
    case 'idError':
      return nothing({ ...state, fields, shownDate: pin(), openerAtPress: null });
    case 'refused':
    case 'retryable':
    case 'notSaved': {
      // A press on the form proves the person is there: `left` goes.
      const unlocked: DraftState = {
        ...state,
        fields,
        shownDate: pin(),
        lateAs: null,
        notice: null,
        openerAtPress: null,
        left: false,
      };
      if (!state.renew) {
        return nothing({ ...unlocked, phase: 'editing' });
      }
      const id = makeId(sources);
      if (id === null) {
        return nothing({ ...unlocked, phase: 'idError', operationId: null });
      }
      return nothing({ ...unlocked, phase: 'editing', operationId: id, renew: false, command: null, reusedId: false });
    }
    default:
      // none has no form; a locked phase ignores the edit.
      return nothing(state);
  }
}

function save(state: DraftState, opener: EntryOpenerStatus, language: Language, sources: DraftSources): Step {
  if (state.phase !== 'editing' && state.phase !== 'refused' && state.phase !== 'retryable' && state.phase !== 'notSaved') {
    return nothing(state);
  }
  const checked = check(state.fields, language);
  // Save sends the date the form shows: the chosen day when there is one, else the shown date.
  const today = sources.readToday();
  const chosen = state.fields.chosenDate;
  const chosenFuture = chosen !== undefined && isFutureDate(chosen, today);
  if (!checked.ok || chosenFuture) {
    // A chosen day that has not come yet (the clock moved back) is the person's own choice: it
    // stays, and Save refuses until another day is chosen or the clock reaches it (L6, C3).
    const notice: DraftNotice = !checked.ok
      ? chosenFuture && checked.notice.kind === 'fields'
        ? { ...checked.notice, date: 'future-chosen' }
        : checked.notice
      : { kind: 'fields', date: 'future-chosen' };
    return nothing({ ...state, phase: 'refused', lateAs: null, notice, openerAtPress: null, left: false });
  }
  // A shown date that has not come yet (local today moved back) sends nothing: the form shows
  // today from now on, and the next Save sends that.
  const shown = state.shownDate ?? today;
  const date = chosen ?? shown;
  if (chosen === undefined && isFutureDate(shown, today)) {
    return nothing({ ...state, phase: 'refused', shownDate: today, lateAs: null, notice: { kind: 'refusal', reason: 'future' }, openerAtPress: null, left: false });
  }
  if (opener !== 'ready') {
    return nothing({ ...state, openerAtPress: opener, left: false });
  }
  let operationId = state.operationId;
  if (state.renew || operationId === null) {
    operationId = makeId(sources);
    if (operationId === null) {
      return nothing({ ...state, phase: 'idError', operationId: null, lateAs: null, notice: null, left: false });
    }
  }
  const command: EntryCommand = {
    operationId,
    kind: state.fields.kind,
    amount: checked.amount,
    categoryCode: checked.categoryCode,
    localDate: date,
    description: state.fields.note,
  };
  return {
    state: {
      ...state,
      phase: 'saving',
      operationId,
      command,
      renew: false,
      reusedId: state.renew || state.operationId === null ? false : state.reusedId,
      left: false,
      shownDate: shown,
      inFlight: { call: 'create', operationId },
      lateAs: null,
      notice: null,
      openerAtPress: null,
    },
    call: { call: 'create', command },
  };
}

function tryAgain(state: DraftState, opener: EntryOpenerStatus, sources: DraftSources): Step {
  switch (state.phase) {
    case 'idError':
      return retryId(state, sources);
    case 'retryable':
    case 'notSaved': {
      const command = state.command;
      if (command === null || state.operationId === null) {
        return nothing(state);
      }
      // The notice stays through a reopen and goes when the command is sent.
      const base: DraftState = { ...state, lateAs: null, openerAtPress: null, left: false };
      if (opener === 'failed') {
        const operationId = state.operationId;
        return {
          state: { ...base, phase: 'reopening', inFlight: { call: 'retry', operationId } },
          call: { call: 'retry', operationId },
        };
      }
      if (opener !== 'ready') {
        return nothing({ ...state, openerAtPress: opener, left: false });
      }
      return {
        state: { ...base, phase: 'saving', notice: null, inFlight: { call: 'create', operationId: command.operationId } },
        call: { call: 'create', command },
      };
    }
    case 'unknown': {
      const operationId = state.operationId;
      if (operationId === null) {
        return nothing(state);
      }
      // Only resolveOperation leaves unknown; a failed opener is retried first.
      const call: Call = opener === 'failed' ? { call: 'retry', operationId } : { call: 'resolve', operationId };
      return {
        state: { ...state, phase: 'resolving', inFlight: { call: call.call, operationId }, openerAtPress: null, left: false },
        call,
      };
    }
    default:
      return nothing(state);
  }
}

function matches(state: DraftState, call: Call['call'], operationId: string): boolean {
  return state.inFlight !== null && state.inFlight.call === call && state.inFlight.operationId === operationId;
}

function created(state: DraftState, operationId: string, result: EntrySaveResult, sources: DraftSources): Step {
  if (!matches(state, 'create', operationId)) {
    return nothing(state);
  }
  switch (result.status) {
    case 'committed':
      return committed(state, operationId, result.entry, 'saved');
    case 'unknown':
      return nothing({ ...settled(state), phase: 'unknown', unknownInARow: state.unknownInARow + 1, retryableInARow: 0 });
    case 'not-committed': {
      const reason = result.reason;
      if (reason === 'operation-reused') {
        // The ID holds another command's entry: only a resolve can say which.
        return {
          state: { ...state, phase: 'reused', reusedId: true, inFlight: { call: 'resolve', operationId } },
          call: { call: 'resolve', operationId },
        };
      }
      if (isRetryable(reason)) {
        return definite(state, 'retryable', {
          notice: { kind: 'retryable', reason },
          retryableInARow: state.retryableInARow + 1,
          unknownInARow: 0,
        });
      }
      return definite(state, 'refused', {
        notice: result.ids === undefined ? { kind: 'refusal', reason } : { kind: 'refusal', reason, ids: result.ids },
        retryableInARow: 0,
        unknownInARow: 0,
        // The storage found the date in the future: the form moves to today, which the next Save sends.
        ...(reason === 'future' ? { shownDate: sources.readToday() } : {}),
      });
    }
  }
}

function resolved(state: DraftState, operationId: string, result: EntryResolveResult): Step {
  if (!matches(state, 'resolve', operationId)) {
    return nothing(state);
  }
  switch (result.status) {
    case 'committed': {
      if (result.entry === null) {
        return committed(state, operationId, null, state.reusedId ? 'earlier' : 'saved');
      }
      const command = state.command;
      const same = command !== null && entryMatchesCommand(result.entry, command);
      return committed(state, operationId, result.entry, state.reusedId || !same ? 'earlier' : 'saved');
    }
    case 'unknown':
      return nothing({ ...settled(state), phase: 'unknown', unknownInARow: state.unknownInARow + 1, retryableInARow: 0 });
    case 'not-committed':
      return definite(state, 'retryable', { notice: { kind: 'retryable' }, unknownInARow: 0 });
  }
}

function reopened(state: DraftState, event: Extract<DraftEvent, { type: 'reopened' }>): Step {
  if (!matches(state, 'retry', event.operationId)) {
    return nothing(state);
  }
  if (state.phase === 'resolving') {
    // Unknown: resolve whatever the opener now says; a not-ready opener gives unknown again.
    return {
      state: { ...state, inFlight: { call: 'resolve', operationId: event.operationId } },
      call: { call: 'resolve', operationId: event.operationId },
    };
  }
  const command = state.command;
  if (event.ready && command !== null) {
    return {
      state: { ...state, phase: 'saving', notice: null, inFlight: { call: 'create', operationId: command.operationId } },
      call: { call: 'create', command },
    };
  }
  // Nothing was sent; the stored command and its ID stay for the next Try again.
  const opener = event.opener === 'ready' ? 'failed' : event.opener;
  const after = settled(state);
  return state.left
    ? nothing({ ...after, phase: 'notSaved', lateAs: 'retryable', openerAtPress: opener })
    : nothing({ ...after, phase: 'retryable', openerAtPress: opener });
}

function timer(state: DraftState, event: Extract<DraftEvent, { type: 'timer' }>): Step {
  if (state.inFlight === null || state.inFlight.operationId !== event.operationId) {
    return nothing(state);
  }
  return nothing(event.which === 'slow' ? { ...state, slow: true } : { ...state, stall: true });
}

function leave(state: DraftState): Step {
  switch (state.phase) {
    case 'editing':
    case 'refused':
    case 'idError':
      if (state.dialog) return nothing({ ...state, dialog: false });
      return isTyped(state.fields) ? nothing({ ...state, dialog: true }) : ended(state, null);
    case 'retryable':
      // A retryable draft always holds a sent command, so it always asks.
      return nothing({ ...state, dialog: !state.dialog });
    case 'reopening':
    case 'saving':
    case 'unknown':
    case 'resolving':
    case 'reused':
      return nothing({ ...state, left: true, dialog: false });
    default:
      return nothing(state);
  }
}

function discard(state: DraftState): Step {
  if (!state.dialog) {
    return nothing(state);
  }
  switch (state.phase) {
    case 'editing':
    case 'refused':
    case 'retryable':
    case 'idError':
      return ended(state, null);
    case 'none':
    case 'notSaved':
      // No form is shown: there is no dialog to answer.
      return nothing(state);
    default:
      // Something is in flight: Discard only closes the dialog.
      return nothing({ ...state, dialog: false });
  }
}

export function step(state: DraftState, event: DraftEvent, sources: DraftSources): Step {
  switch (event.type) {
    case 'open':
      return open(state, sources);
    case 'edit':
      return edit(state, event.patch, sources);
    case 'save':
      return save(state, event.opener, event.language, sources);
    case 'tryAgain':
      return tryAgain(state, event.opener, sources);
    case 'created':
      return created(state, event.operationId, event.result, sources);
    case 'resolved':
      return resolved(state, event.operationId, event.result);
    case 'reopened':
      return reopened(state, event);
    case 'timer':
      return timer(state, event);
    case 'leave':
      return leave(state);
    case 'keepEditing':
      return nothing(state.dialog ? { ...state, dialog: false } : state);
    case 'discard':
      return discard(state);
  }
}
