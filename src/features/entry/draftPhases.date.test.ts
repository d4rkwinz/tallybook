import type { LocalDate } from '../../shared/rules/localDate';
import { DEFAULT_FIELDS, INITIAL_STATE, LOCKED_PHASES, step, type Call, type DraftEvent, type DraftSources, type DraftState } from './draftPhases';
import type { EntryCommand } from './ports';

// The date on the screen is the date of the command that is sent or stored, in
// every phase (the table "The date of each phase" of the record-entry-form design).
// Save sends the shown date; a shown date after local today at the press, or a
// `future` answer of the storage, sends nothing more and moves the form to today.

const date = (text: string) => text as LocalDate;
const MAY_31 = date('2027-05-31');
const JUNE_1 = date('2027-06-01');
const typed = { ...DEFAULT_FIELDS, amount: '45.000', note: 'cafe' };

type Clock = DraftSources & { today: LocalDate; ids: number };

function clock(today: LocalDate): Clock {
  const c: Clock = {
    today,
    ids: 0,
    newOperationId: () => {
      c.ids += 1;
      return `id-${c.ids}`;
    },
    readToday: () => c.today,
  };
  return c;
}

function run(state: DraftState, events: readonly DraftEvent[], sources: Clock) {
  const calls: Call[] = [];
  let current = state;
  for (const event of events) {
    const next = step(current, event, sources);
    current = next.state;
    if (next.call) calls.push(next.call);
  }
  return { state: current, calls };
}

const SAVE: DraftEvent = { type: 'save', opener: 'ready', language: 'vi' };
const TRY: DraftEvent = { type: 'tryAgain', opener: 'ready' };
const created = (operationId: string, result: Extract<DraftEvent, { type: 'created' }>['result']): DraftEvent => ({
  type: 'created',
  operationId,
  result,
});
const FUTURE = { status: 'not-committed', reason: 'future' } as const;
const STORAGE_ERROR = { status: 'not-committed', reason: 'storage-error' } as const;
const sentDates = (calls: readonly Call[]) => calls.map((call) => (call.call === 'create' ? call.command.localDate : call.call));

/** A form opened on `opened` whose amount was typed then. */
function typedOn(opened: LocalDate): { state: DraftState; sources: Clock } {
  const sources = clock(opened);
  const { state } = run(INITIAL_STATE, [{ type: 'open' }, { type: 'edit', patch: { amount: typed.amount } }, { type: 'edit', patch: { note: typed.note } }], sources);
  return { state, sources };
}

describe('the date of each phase', () => {
  it('editing: an untouched form shows and sends today at the press; a typed one shows and sends its pinned date', () => {
    const untouched = clock(MAY_31);
    const opened = run(INITIAL_STATE, [{ type: 'open' }], untouched).state;
    expect(opened.shownDate).toBeNull();
    // The fields of an untouched form, as if set without an edit: Save takes today at the press.
    untouched.today = JUNE_1;
    const sent = run({ ...opened, fields: typed }, [SAVE], untouched);
    expect(sentDates(sent.calls)).toEqual([JUNE_1]);
    expect(sent.state.shownDate).toBe(JUNE_1);

    // Typed before midnight, saved after it: the shown date is sent and stays on the screen.
    const { state, sources } = typedOn(MAY_31);
    sources.today = JUNE_1;
    const saved = run(state, [SAVE], sources);
    expect(sentDates(saved.calls)).toEqual([MAY_31]);
    expect(saved.state).toMatchObject({ phase: 'saving', shownDate: MAY_31, command: { localDate: MAY_31 } });
  });

  it('editing and refused: a shown date after today at the press sends nothing, shows the future message and moves to today', () => {
    const { state, sources } = typedOn(JUNE_1);
    sources.today = MAY_31;
    const refused = run(state, [SAVE], sources);
    expect(refused.calls).toEqual([]);
    expect(refused.state).toMatchObject({
      phase: 'refused',
      shownDate: MAY_31,
      operationId: 'id-1',
      notice: { kind: 'refusal', reason: 'future' },
      renew: false,
    });
    expect(sources.ids).toBe(1);

    // The next Save sends the day now shown, with the same ID: nothing was sent before.
    const next = run(refused.state, [SAVE], sources);
    expect(sentDates(next.calls)).toEqual([MAY_31]);
    expect(next.state).toMatchObject({ phase: 'saving', shownDate: MAY_31, operationId: 'id-1', notice: null });
    expect(sources.ids).toBe(1);
  });

  it('a field error at the press keeps the shown date; the date check comes after the fields', () => {
    const { state, sources } = typedOn(JUNE_1);
    sources.today = MAY_31;
    const empty = run(state, [{ type: 'edit', patch: { amount: '' } }, SAVE], sources);
    expect(empty.calls).toEqual([]);
    expect(empty.state).toMatchObject({ phase: 'refused', shownDate: JUNE_1, notice: { kind: 'fields', amount: 'empty' } });
  });

  it('saving and the locked phases show the date of the command in flight', () => {
    const { state, sources } = typedOn(MAY_31);
    sources.today = JUNE_1;
    const saving = run(state, [SAVE], sources).state;
    const unknown = run(saving, [created('id-1', { status: 'unknown' })], sources).state;
    const resolving = run(unknown, [TRY], sources).state;
    const reused = run(saving, [created('id-1', { status: 'not-committed', reason: 'operation-reused' })], sources).state;
    for (const locked of [saving, unknown, resolving, reused]) {
      expect(LOCKED_PHASES).toContain(locked.phase);
      expect({ phase: locked.phase, shown: locked.shownDate }).toEqual({ phase: locked.phase, shown: locked.command!.localDate });
    }
    expect(saving.shownDate).toBe(MAY_31);
  });

  it('retryable: Try again sends the stored command with its date, the date the form shows', () => {
    const { state, sources } = typedOn(MAY_31);
    const retryable = run(state, [SAVE, created('id-1', STORAGE_ERROR)], sources).state;
    expect(retryable).toMatchObject({ phase: 'retryable', shownDate: MAY_31 });
    sources.today = JUNE_1;
    const retried = run(retryable, [TRY], sources);
    expect(sentDates(retried.calls)).toEqual([MAY_31]);
    expect(retried.state).toMatchObject({ phase: 'saving', shownDate: MAY_31 });

    // A retry through a failed opener: reopening shows the stored date too.
    const reopening = run(retryable, [{ type: 'tryAgain', opener: 'failed' }], sources).state;
    expect(reopening).toMatchObject({ phase: 'reopening', shownDate: MAY_31, command: { localDate: MAY_31 } });
  });

  it('a future answer of the storage to a first save moves the form to today; the next Save sends today with a new ID', () => {
    const { state, sources } = typedOn(JUNE_1);
    const saving = run(state, [SAVE], sources).state;
    // Today moves back between the press and the write job.
    sources.today = MAY_31;
    const refused = run(saving, [created('id-1', FUTURE)], sources);
    expect(refused.calls).toEqual([]);
    expect(refused.state).toMatchObject({
      phase: 'refused',
      shownDate: MAY_31,
      notice: { kind: 'refusal', reason: 'future' },
      renew: true,
      inFlight: null,
    });
    const next = run(refused.state, [SAVE], sources);
    expect(sentDates(next.calls)).toEqual([MAY_31]);
    expect(next.state).toMatchObject({ phase: 'saving', shownDate: MAY_31, operationId: 'id-2' });
  });

  it('a future answer to a retry of a stored command moves the form to today; an edit and Save send today', () => {
    const { state, sources } = typedOn(JUNE_1);
    const retryable = run(state, [SAVE, created('id-1', STORAGE_ERROR)], sources).state;
    // The clock went back before Try again: the stored command keeps its date and the storage refuses it.
    sources.today = MAY_31;
    const retried = run(retryable, [TRY], sources);
    expect(sentDates(retried.calls)).toEqual([JUNE_1]);
    const refused = run(retried.state, [created('id-1', FUTURE)], sources).state;
    expect(refused).toMatchObject({ phase: 'refused', shownDate: MAY_31, notice: { kind: 'refusal', reason: 'future' } });
    // The draft can be edited, and the next Save sends today with an ID by the rule of a refused draft.
    const edited = run(refused, [{ type: 'edit', patch: { note: 'cafe sang' } }], sources);
    expect(edited.state).toMatchObject({ phase: 'editing', shownDate: MAY_31, operationId: 'id-2', command: null });
    const next = run(edited.state, [SAVE], sources);
    expect(sentDates(next.calls)).toEqual([MAY_31]);
    expect(next.state.command).toMatchObject({ operationId: 'id-2', localDate: MAY_31, description: 'cafe sang' });
  });

  it('a future answer after leaving waits in notSaved with today and opens as refused showing today', () => {
    const { state, sources } = typedOn(JUNE_1);
    const left = run(state, [SAVE, { type: 'leave' }], sources).state;
    sources.today = MAY_31;
    const waiting = run(left, [created('id-1', FUTURE)], sources).state;
    expect(waiting).toMatchObject({ phase: 'notSaved', lateAs: 'refused', shownDate: MAY_31 });
    const reopened = run(waiting, [{ type: 'open' }], sources).state;
    expect(reopened).toMatchObject({ phase: 'refused', shownDate: MAY_31, notice: { kind: 'refusal', reason: 'future' } });
  });

  it('every other refusal keeps the shown date', () => {
    const { state, sources } = typedOn(MAY_31);
    sources.today = JUNE_1;
    const refused = run(state, [SAVE, created('id-1', { status: 'not-committed', reason: 'overflow' })], sources).state;
    expect(refused).toMatchObject({ phase: 'refused', shownDate: MAY_31 });
  });

  it('the command sent is always the date shown at the press', () => {
    const days = [MAY_31, JUNE_1, date('2027-06-02')];
    for (const opened of days) {
      for (const pressed of days) {
        const { state, sources } = typedOn(opened);
        sources.today = pressed;
        let current = state;
        const sent: EntryCommand[] = [];
        for (let press = 0; press < 2 && sent.length === 0; press += 1) {
          const shown = current.shownDate;
          const next = step(current, SAVE, sources);
          if (next.call?.call === 'create') {
            expect(next.call.command.localDate).toBe(shown);
            sent.push(next.call.command);
          }
          current = next.state;
        }
        expect({ opened, pressed, sent: sent.map((c) => c.localDate) }).toEqual({
          opened,
          pressed,
          sent: [opened <= pressed ? opened : pressed],
        });
      }
    }
  });
});
