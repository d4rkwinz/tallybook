import type { LocalDate } from '../../shared/rules/localDate';
import {
  DEFAULT_FIELDS,
  INITIAL_STATE,
  PHASES,
  REASON_MESSAGES,
  TABLE_EVENTS,
  step,
  type Call,
  type DraftEvent,
  type DraftSources,
  type DraftState,
  type Phase,
  type Step,
  type TableEvent,
} from './draftPhases';
import type { EntryCommand, EntryRecord } from './ports';

const date = (text: string) => text as LocalDate;
const TODAY = date('2027-05-21');
const OP = 'op-A';

const COMMAND: EntryCommand = {
  operationId: OP,
  kind: 'expense',
  amount: 45000,
  categoryCode: 'food',
  localDate: TODAY,
  description: 'cafe',
};
const SAME_ENTRY: EntryRecord = {
  id: 'entry-1',
  kind: 'expense',
  amount: 45000,
  categoryCode: 'food',
  localDate: TODAY,
  description: 'cafe',
};
/** Stored by another command with the same ID: another amount, kind, category and month. */
const OTHER_ENTRY: EntryRecord = {
  id: 'entry-0',
  kind: 'income',
  amount: 54000,
  categoryCode: 'income',
  localDate: date('2027-04-30'),
  description: '',
};

type Counting = { -readonly [K in keyof DraftSources]: DraftSources[K] } & { ids: number; days: number };

function sources(): Counting {
  const counting: Counting = {
    ids: 0,
    days: 0,
    newOperationId: () => {
      counting.ids += 1;
      return `id-${counting.ids}`;
    },
    readToday: () => {
      counting.days += 1;
      return TODAY;
    },
  };
  return counting;
}

function failingIds(): Counting {
  const counting = sources();
  counting.newOperationId = () => {
    counting.ids += 1;
    throw new Error('no ID');
  };
  return counting;
}

/** Runs events in order; collects the calls and counts the IDs made. */
function run(state: DraftState, events: readonly DraftEvent[], from: Counting = sources()) {
  const calls: Call[] = [];
  let current = state;
  for (const event of events) {
    const next = step(current, event, from);
    current = next.state;
    if (next.call) calls.push(next.call);
  }
  return { state: current, calls, ids: from.ids };
}

const typed = { ...DEFAULT_FIELDS, amount: '45.000', note: 'cafe' };
const base: DraftState = { ...INITIAL_STATE, operationId: OP, fields: typed, shownDate: TODAY };

/** One state per phase, as the store reaches it, the person on the form. */
const FIXTURES: Record<Phase, DraftState> = {
  none: INITIAL_STATE,
  editing: { ...base, phase: 'editing' },
  refused: { ...base, phase: 'refused', command: COMMAND, renew: true, notice: { kind: 'refusal', reason: 'overflow' } },
  retryable: {
    ...base,
    phase: 'retryable',
    command: COMMAND,
    renew: true,
    notice: { kind: 'retryable', reason: 'storage-error' },
    retryableInARow: 1,
  },
  reopening: { ...base, phase: 'reopening', command: COMMAND, inFlight: { call: 'retry', operationId: OP } },
  saving: { ...base, phase: 'saving', command: COMMAND, inFlight: { call: 'create', operationId: OP } },
  unknown: { ...base, phase: 'unknown', command: COMMAND, unknownInARow: 1 },
  resolving: { ...base, phase: 'resolving', command: COMMAND, inFlight: { call: 'resolve', operationId: OP }, unknownInARow: 1 },
  reused: { ...base, phase: 'reused', command: COMMAND, reusedId: true, inFlight: { call: 'resolve', operationId: OP } },
  notSaved: {
    ...base,
    phase: 'notSaved',
    lateAs: 'retryable',
    command: COMMAND,
    renew: true,
    notice: { kind: 'retryable', reason: 'storage-error' },
  },
  idError: { ...base, phase: 'idError', operationId: null },
};

/** A result event for the call in flight in this state (createEntry when none is). */
type SaveAnswer = Extract<DraftEvent, { type: 'created' }>['result'];
type ResolveAnswer = Extract<DraftEvent, { type: 'resolved' }>['result'];

function result(state: DraftState, save: SaveAnswer, resolve: ResolveAnswer, operationId = OP): DraftEvent {
  return state.inFlight?.call === 'resolve'
    ? { type: 'resolved', operationId, result: resolve }
    : { type: 'created', operationId, result: save };
}

/** The event of the table, built for a phase's state; Discard and keep act on the open dialog. */
const EVENTS: Record<TableEvent, (state: DraftState) => [DraftState, DraftEvent]> = {
  open: (s) => [s, { type: 'open' }],
  edit: (s) => [s, { type: 'edit', patch: { amount: '46.000' } }],
  save: (s) => [s, { type: 'save', opener: 'ready', language: 'vi' }],
  tryAgain: (s) => [s, { type: 'tryAgain', opener: 'ready' }],
  committed: (s) => [s, result(s, { status: 'committed', replayed: false, entry: SAME_ENTRY }, { status: 'committed', entry: SAME_ENTRY })],
  resolveCommittedOther: (s) => [s, { type: 'resolved', operationId: OP, result: { status: 'committed', entry: OTHER_ENTRY } }],
  committedNoEntry: (s) => [
    s,
    result(s, { status: 'committed', replayed: false, entry: null, reason: 'deleted' }, { status: 'committed', entry: null, reason: 'deleted' }),
  ],
  refusal: (s) => [s, { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'overflow' } }],
  retryableError: (s) => [s, { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'storage-error' } }],
  operationReused: (s) => [s, { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'operation-reused' } }],
  resolveNotCommitted: (s) => [s, { type: 'resolved', operationId: OP, result: { status: 'not-committed' } }],
  unknown: (s) => [s, result(s, { status: 'unknown' }, { status: 'unknown' })],
  timer2s: (s) => [s, { type: 'timer', operationId: OP, which: 'slow' }],
  timer15s: (s) => [s, { type: 'timer', operationId: OP, which: 'stall' }],
  leave: (s) => [s, { type: 'leave' }],
  discard: (s) => [{ ...s, dialog: true }, { type: 'discard' }],
  otherOperationId: (s) => [
    s,
    result(s, { status: 'committed', replayed: false, entry: { ...SAME_ENTRY, id: 'x' } }, { status: 'committed', entry: SAME_ENTRY }, 'op-B'),
  ],
  keepEditing: (s) => [{ ...s, dialog: true }, { type: 'keepEditing' }],
  reopenReady: (s) => [s, { type: 'reopened', operationId: OP, ready: true, opener: 'ready' }],
  reopenFailed: (s) => [s, { type: 'reopened', operationId: OP, ready: false, opener: 'failed' }],
};

type Outcome = { before: DraftState; after: Step; ids: number };
type Expectation = (outcome: Outcome) => void;

/** "–" and "ignored": the event changes nothing, sends nothing and makes no ID. */
const NOTHING: Expectation = ({ before, after, ids }) => {
  expect(after.state).toEqual(before);
  expect(after.call).toBeNull();
  expect(ids).toBe(0);
};

/** Only the named keys change; no call and no ID. */
const only =
  (patch: Partial<DraftState>): Expectation =>
  ({ before, after, ids }) => {
    expect(after.state).toEqual({ ...before, ...patch });
    expect(after.call).toBeNull();
    expect(ids).toBe(0);
  };

const ENDED =
  (outcome: DraftState['outcome']): Expectation =>
  ({ after, ids }) => {
    expect(after.state).toEqual({ ...INITIAL_STATE, outcome });
    expect(after.call).toBeNull();
    expect(ids).toBe(0);
  };

const SAVED_HERE = { month: '2027-05', kind: 'expense', notice: 'saved', operationId: OP } as DraftState['outcome'];
const EARLIER_HERE = { ...SAVED_HERE!, notice: 'earlier' } as DraftState['outcome'];
const EARLIER_OTHER = { month: '2027-04', kind: 'income', notice: 'earlier', operationId: OP } as DraftState['outcome'];

const sends =
  (call: Call, phase: Phase, ids: number, operationId = OP): Expectation =>
  ({ after, ids: made }) => {
    expect(after.call).toEqual(call);
    expect(after.state.phase).toBe(phase);
    expect(after.state.operationId).toBe(operationId);
    expect(after.state.inFlight).toEqual({ call: call.call, operationId });
    expect(made).toBe(ids);
  };

const createWith = (operationId: string): Call => ({ call: 'create', command: { ...COMMAND, operationId } });

const editedTo =
  (phase: Phase, ids: number, operationId: string | null): Expectation =>
  ({ after, ids: made }) => {
    expect(after.state.phase).toBe(phase);
    expect(after.state.fields.amount).toBe('46.000');
    expect(after.state.operationId).toBe(operationId);
    expect(after.call).toBeNull();
    expect(made).toBe(ids);
  };

const unlockedAs =
  (phase: Phase, patch: Partial<DraftState>): Expectation =>
  ({ before, after, ids }) => {
    expect(after.state).toEqual({ ...before, phase, inFlight: null, renew: true, ...patch });
    expect(after.call).toBeNull();
    expect(ids).toBe(0);
  };

const LOCKED_NOTHING = { reopening: NOTHING, saving: NOTHING, unknown: NOTHING, resolving: NOTHING, reused: NOTHING };
const IN_FLIGHT = (patch: Partial<DraftState>) => ({
  reopening: only(patch),
  saving: only(patch),
  unknown: NOTHING,
  resolving: only(patch),
  reused: only(patch),
});

const EXPECT: Record<TableEvent, Record<Phase, Expectation>> = {
  open: {
    none: ({ after, ids }) => {
      expect(after.state).toEqual({ ...INITIAL_STATE, phase: 'editing', operationId: 'id-1' });
      expect(ids).toBe(1);
    },
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    ...LOCKED_NOTHING,
    notSaved: only({ phase: 'retryable', lateAs: null }),
    idError: ({ before, after, ids }) => {
      expect(after.state).toEqual({ ...before, phase: 'editing', operationId: 'id-1' });
      expect(ids).toBe(1);
    },
  },
  edit: {
    none: NOTHING,
    editing: editedTo('editing', 0, OP),
    refused: editedTo('editing', 1, 'id-1'),
    retryable: editedTo('editing', 1, 'id-1'),
    ...LOCKED_NOTHING,
    notSaved: editedTo('editing', 1, 'id-1'),
    idError: editedTo('idError', 0, null),
  },
  save: {
    none: NOTHING,
    editing: sends(createWith(OP), 'saving', 0),
    refused: sends(createWith('id-1'), 'saving', 1, 'id-1'),
    retryable: sends(createWith('id-1'), 'saving', 1, 'id-1'),
    ...LOCKED_NOTHING,
    notSaved: sends(createWith('id-1'), 'saving', 1, 'id-1'),
    idError: NOTHING,
  },
  tryAgain: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: sends(createWith(OP), 'saving', 0),
    reopening: NOTHING,
    saving: NOTHING,
    unknown: sends({ call: 'resolve', operationId: OP }, 'resolving', 0),
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: sends(createWith(OP), 'saving', 0),
    idError: ({ before, after, ids }) => {
      expect(after.state).toEqual({ ...before, phase: 'editing', operationId: 'id-1' });
      expect(ids).toBe(1);
    },
  },
  committed: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: ENDED(SAVED_HERE),
    unknown: NOTHING,
    resolving: ENDED(SAVED_HERE),
    reused: ENDED(EARLIER_HERE),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  resolveCommittedOther: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: NOTHING,
    unknown: NOTHING,
    resolving: ENDED(EARLIER_OTHER),
    reused: ENDED(EARLIER_OTHER),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  committedNoEntry: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: ENDED(SAVED_HERE),
    unknown: NOTHING,
    resolving: ENDED(SAVED_HERE),
    reused: ENDED(EARLIER_HERE),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  refusal: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: unlockedAs('refused', { notice: { kind: 'refusal', reason: 'overflow' } }),
    unknown: NOTHING,
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: NOTHING,
    idError: NOTHING,
  },
  retryableError: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: unlockedAs('retryable', { notice: { kind: 'retryable', reason: 'storage-error' }, retryableInARow: 1 }),
    unknown: NOTHING,
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: NOTHING,
    idError: NOTHING,
  },
  operationReused: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: sends({ call: 'resolve', operationId: OP }, 'reused', 0),
    unknown: NOTHING,
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: NOTHING,
    idError: NOTHING,
  },
  resolveNotCommitted: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: NOTHING,
    unknown: NOTHING,
    resolving: unlockedAs('retryable', { notice: { kind: 'retryable' }, unknownInARow: 0 }),
    reused: unlockedAs('retryable', { notice: { kind: 'retryable' }, unknownInARow: 0 }),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  unknown: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: only({ phase: 'unknown', inFlight: null, unknownInARow: 1 }),
    unknown: NOTHING,
    resolving: only({ phase: 'unknown', inFlight: null, unknownInARow: 2 }),
    reused: only({ phase: 'unknown', inFlight: null, unknownInARow: 1 }),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  timer2s: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    ...IN_FLIGHT({ slow: true }),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  timer15s: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    ...IN_FLIGHT({ stall: true }),
    notSaved: NOTHING,
    idError: NOTHING,
  },
  leave: {
    none: NOTHING,
    editing: only({ dialog: true }),
    refused: only({ dialog: true }),
    retryable: only({ dialog: true }),
    reopening: only({ left: true }),
    saving: only({ left: true }),
    unknown: only({ left: true }),
    resolving: only({ left: true }),
    reused: only({ left: true }),
    notSaved: NOTHING,
    idError: only({ dialog: true }),
  },
  discard: {
    none: NOTHING,
    editing: ENDED(null),
    refused: ENDED(null),
    retryable: ENDED(null),
    reopening: only({ dialog: false }),
    saving: only({ dialog: false }),
    unknown: only({ dialog: false }),
    resolving: only({ dialog: false }),
    reused: only({ dialog: false }),
    notSaved: NOTHING,
    idError: ENDED(null),
  },
  otherOperationId: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: NOTHING,
    saving: NOTHING,
    unknown: NOTHING,
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: NOTHING,
    idError: NOTHING,
  },
  keepEditing: {
    none: only({ dialog: false }),
    editing: only({ dialog: false }),
    refused: only({ dialog: false }),
    retryable: only({ dialog: false }),
    reopening: only({ dialog: false }),
    saving: only({ dialog: false }),
    unknown: only({ dialog: false }),
    resolving: only({ dialog: false }),
    reused: only({ dialog: false }),
    notSaved: only({ dialog: false }),
    idError: only({ dialog: false }),
  },
  reopenReady: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: sends(createWith(OP), 'saving', 0),
    saving: NOTHING,
    unknown: NOTHING,
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: NOTHING,
    idError: NOTHING,
  },
  reopenFailed: {
    none: NOTHING,
    editing: NOTHING,
    refused: NOTHING,
    retryable: NOTHING,
    reopening: only({ phase: 'retryable', inFlight: null, openerAtPress: 'failed' }),
    saving: NOTHING,
    unknown: NOTHING,
    resolving: NOTHING,
    reused: NOTHING,
    notSaved: NOTHING,
    idError: NOTHING,
  },
};

const ALL_EVENTS = (state: DraftState): DraftEvent[] =>
  TABLE_EVENTS.map((name) => EVENTS[name](state)[1]).concat([
    { type: 'tryAgain', opener: 'failed' },
    { type: 'save', opener: 'failed', language: 'en' },
    { type: 'edit', patch: { kind: 'income' } },
  ]);

describe('draft phases', () => {
  it('has an expectation for every phase and event of the table', () => {
    expect(PHASES).toHaveLength(11);
    const missing: string[] = [];
    for (const name of TABLE_EVENTS) {
      for (const phase of PHASES) {
        const expectation = (EXPECT as Partial<Record<string, Partial<Record<string, Expectation>>>>)[name]?.[phase];
        if (expectation === undefined) {
          missing.push(`${name} in ${phase}`);
          continue;
        }
        const from = sources();
        const [before, event] = EVENTS[name](FIXTURES[phase]);
        expect(before.phase).toBe(phase);
        const after = step(before, event, from);
        try {
          expectation({ before, after, ids: from.ids });
        } catch (error) {
          throw new Error(`${name} in ${phase}: ${(error as Error).message}`);
        }
      }
    }
    expect(missing).toEqual([]);
    // The test itself fails when the lists grow without a row here.
    expect(Object.keys(EXPECT).sort()).toEqual([...TABLE_EVENTS].sort());
  });

  it('follows the phase by event table', () => {
    const vi = (amount: string): DraftEvent[] => [
      { type: 'edit', patch: { amount } },
      { type: 'save', opener: 'ready', language: 'vi' },
    ];
    const opened = run(INITIAL_STATE, [{ type: 'open' }]);
    expect(opened.state.phase).toBe('editing');

    // After a definite not-committed the next command gets a new ID, at the first edit or the Save, whichever comes first.
    for (const answer of [
      { status: 'not-committed', reason: 'overflow' },
      { status: 'not-committed', reason: 'storage-error' },
    ] as const) {
      const from = sources();
      const first = run(INITIAL_STATE, [{ type: 'open' }, ...vi('45.000')], from);
      expect(first.calls).toEqual([{ call: 'create', command: { ...COMMAND, operationId: 'id-1', description: '' } }]);
      const answered = run(first.state, [{ type: 'created', operationId: 'id-1', result: answer }], from);
      expect(answered.ids).toBe(1);
      const byEdit = run(answered.state, vi('46.000'), from);
      expect(byEdit.ids).toBe(2);
      expect(byEdit.calls).toEqual([{ call: 'create', command: { ...COMMAND, operationId: 'id-2', amount: 46000, description: '' } }]);

      const from2 = sources();
      const second = run(INITIAL_STATE, [{ type: 'open' }, ...vi('45.000'), { type: 'created', operationId: 'id-1', result: answer }], from2);
      const bySave = run(second.state, [{ type: 'save', opener: 'ready', language: 'vi' }], from2);
      expect(bySave.ids).toBe(2);
      expect(bySave.calls[0]).toEqual({ call: 'create', command: { ...COMMAND, operationId: 'id-2', description: '' } });
    }

    // A retry after a language change sends the stored command; the text is not parsed again.
    const failed = run(INITIAL_STATE, [
      { type: 'open' },
      ...vi('45.000'),
      { type: 'created', operationId: 'id-1', result: { status: 'not-committed', reason: 'storage-error' } },
    ]);
    const retried = run(failed.state, [{ type: 'tryAgain', opener: 'ready' }]);
    expect(retried.calls).toEqual([{ call: 'create', command: failed.state.command }]);
    expect(failed.state.command?.amount).toBe(45000);
    // Parsed again in English, the same text would be refused as a fraction.
    const parsedAgain = run(failed.state, [{ type: 'save', opener: 'ready', language: 'en' }]);
    expect(parsedAgain.calls).toEqual([]);
    expect(parsedAgain.state.notice).toEqual({ kind: 'fields', amount: 'fraction' });

    // A rejected promise reaches the table as unknown.
    expect(run(FIXTURES.saving, [{ type: 'created', operationId: OP, result: { status: 'unknown' } }]).state.phase).toBe('unknown');

    // A result with another operation ID is ignored in every phase.
    for (const phase of PHASES) {
      const before = FIXTURES[phase];
      for (const event of [
        { type: 'created', operationId: 'op-B', result: { status: 'committed', replayed: false, entry: SAME_ENTRY } },
        { type: 'created', operationId: 'op-B', result: { status: 'not-committed', reason: 'storage-error' } },
        { type: 'resolved', operationId: 'op-B', result: { status: 'committed', entry: SAME_ENTRY } },
        { type: 'reopened', operationId: 'op-B', ready: true, opener: 'ready' },
        { type: 'timer', operationId: 'op-B', which: 'stall' },
      ] as DraftEvent[]) {
        expect(run(before, [event])).toEqual({ state: before, calls: [], ids: 0 });
      }
    }

    // An edit in a locked phase is ignored.
    for (const phase of ['reopening', 'saving', 'unknown', 'resolving', 'reused'] as const) {
      const before = FIXTURES[phase];
      expect(run(before, [{ type: 'edit', patch: { amount: '1' } }, { type: 'edit', patch: { kind: 'income' } }])).toEqual({
        state: before,
        calls: [],
        ids: 0,
      });
    }

    // Discard outside editing, refused, retryable and idError closes the dialog and changes nothing.
    for (const phase of ['reopening', 'saving', 'unknown', 'resolving', 'reused'] as const) {
      const before = { ...FIXTURES[phase], dialog: true };
      expect(run(before, [{ type: 'discard' }])).toEqual({ state: { ...before, dialog: false }, calls: [], ids: 0 });
    }

    // Leaving an unchanged form ends the draft; the next open makes a new draft and ID.
    const unchanged = run(INITIAL_STATE, [{ type: 'open' }, { type: 'leave' }, { type: 'open' }]);
    expect(unchanged.state).toMatchObject({ phase: 'editing', operationId: 'id-2', shownDate: null });
    expect(run(INITIAL_STATE, [{ type: 'open' }, { type: 'edit', patch: { amount: '5' } }, { type: 'edit', patch: { amount: '' } }, { type: 'leave' }]).state.phase).toBe('none');

    // Late results after leaving.
    const left = (phase: 'saving' | 'resolving' | 'reopening') => run(FIXTURES[phase], [{ type: 'leave' }]).state;
    const lateRefusal = run(left('saving'), [
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'overflow' } },
    ]).state;
    expect(lateRefusal).toMatchObject({ phase: 'notSaved', lateAs: 'refused', left: true });
    expect(run(lateRefusal, [{ type: 'open' }]).state).toMatchObject({
      phase: 'refused',
      left: false,
      notice: { kind: 'refusal', reason: 'overflow' },
      fields: typed,
      operationId: OP,
    });
    const lateStorage = run(left('saving'), [
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'storage-error' } },
    ]).state;
    expect(lateStorage).toMatchObject({ phase: 'notSaved', lateAs: 'retryable' });
    expect(run(lateStorage, [{ type: 'open' }]).state).toMatchObject({ phase: 'retryable', operationId: OP, command: COMMAND });
    const lateResolve = run(left('resolving'), [{ type: 'resolved', operationId: OP, result: { status: 'not-committed' } }]).state;
    expect(lateResolve).toMatchObject({ phase: 'notSaved', lateAs: 'retryable' });
    const lateReopen = run(left('reopening'), [{ type: 'reopened', operationId: OP, ready: false, opener: 'failed' }]);
    expect(lateReopen.state).toMatchObject({ phase: 'notSaved', lateAs: 'retryable', openerAtPress: 'failed', command: COMMAND });
    expect(lateReopen.calls).toEqual([]);
    const lateUnknown = run(left('saving'), [{ type: 'created', operationId: OP, result: { status: 'unknown' } }]).state;
    expect(lateUnknown).toMatchObject({ phase: 'unknown', left: true });
    const reopenedUnknown = run(lateUnknown, [{ type: 'open' }, { type: 'tryAgain', opener: 'ready' }]);
    expect(reopenedUnknown.calls).toEqual([{ call: 'resolve', operationId: OP }]);

    // Committed without an entry takes the month and kind of the stored command.
    const lastMonth = { ...COMMAND, localDate: date('2027-04-30'), kind: 'income' as const, categoryCode: 'income' as const };
    expect(
      run({ ...FIXTURES.saving, command: lastMonth }, [
        { type: 'created', operationId: OP, result: { status: 'committed', replayed: false, entry: null, reason: 'stored-value-problem' } },
      ]).state.outcome,
    ).toEqual({ month: '2027-04', kind: 'income', notice: 'saved', operationId: OP });

    // Answer a: a resolve committed with an entry that differs in one field ends with the earlier-version notice.
    const differing: EntryRecord[] = [
      { ...SAME_ENTRY, amount: 54000 },
      { ...SAME_ENTRY, kind: 'income' },
      { ...SAME_ENTRY, categoryCode: 'shopping' },
      { ...SAME_ENTRY, localDate: date('2027-04-30') },
      { ...SAME_ENTRY, description: 'cafe sang' },
    ];
    for (const entry of differing) {
      const ended = run(FIXTURES.resolving, [{ type: 'resolved', operationId: OP, result: { status: 'committed', entry } }]).state;
      expect(ended.phase).toBe('none');
      expect(ended.outcome).toEqual({ month: entry.localDate.slice(0, 7), kind: entry.kind, notice: 'earlier', operationId: OP });
    }
    const nfd = { ...SAME_ENTRY, id: 'entry-9', description: 'cà phê'.normalize('NFD') };
    const nfcCommand = { ...COMMAND, description: 'cà phê'.normalize('NFC') };
    expect(
      run({ ...FIXTURES.resolving, command: nfcCommand }, [{ type: 'resolved', operationId: OP, result: { status: 'committed', entry: nfd } }]).state
        .outcome,
    ).toEqual(SAVED_HERE);

    // idError: leaving a typed draft asks; Discard ends it with no call; an unchanged one ends on leave.
    const idError = run(INITIAL_STATE, [{ type: 'open' }], failingIds());
    expect(idError.state.phase).toBe('idError');
    const typedIdError = run(idError.state, [{ type: 'edit', patch: { amount: '45000' } }, { type: 'leave' }], failingIds());
    expect(typedIdError.state).toMatchObject({ phase: 'idError', dialog: true, fields: { amount: '45000' } });
    expect(run(typedIdError.state, [{ type: 'discard' }], failingIds())).toMatchObject({ state: { phase: 'none' }, calls: [] });
    expect(run(idError.state, [{ type: 'leave' }], failingIds()).state.phase).toBe('none');
    expect(run(idError.state, [{ type: 'save', opener: 'ready', language: 'vi' }], failingIds()).calls).toEqual([]);

    // No event in unknown, resolving or reused calls createEntry or makes an ID.
    for (const phase of ['unknown', 'resolving', 'reused'] as const) {
      for (const event of ALL_EVENTS(FIXTURES[phase])) {
        const from = sources();
        const after = step(FIXTURES[phase], event, from);
        expect({ phase, event: event.type, create: after.call?.call === 'create', ids: from.ids }).toEqual({
          phase,
          event: event.type,
          create: false,
          ids: 0,
        });
      }
    }
    // Try again in unknown retries a failed opener first, then resolves; never createEntry.
    const viaRetry = run(FIXTURES.unknown, [
      { type: 'tryAgain', opener: 'failed' },
      { type: 'reopened', operationId: OP, ready: false, opener: 'failed' },
      { type: 'resolved', operationId: OP, result: { status: 'unknown' } },
    ]);
    expect(viaRetry.calls).toEqual([
      { call: 'retry', operationId: OP },
      { call: 'resolve', operationId: OP },
    ]);
    expect(viaRetry.state).toMatchObject({ phase: 'unknown', unknownInARow: 2, operationId: OP });
  });

  it('leaves an unchanged refused form, clears what a press proves stale, and keeps what the person needs', () => {
    // An unchanged form in refused (Save on the empty form) leaves without a question.
    const emptyRefused = run(INITIAL_STATE, [{ type: 'open' }, { type: 'save', opener: 'ready', language: 'vi' }]);
    expect(emptyRefused.state).toMatchObject({ phase: 'refused', notice: { kind: 'fields', amount: 'empty' } });
    expect(run(emptyRefused.state, [{ type: 'leave' }]).state).toEqual(INITIAL_STATE);
    // A typed refused form asks; back again closes the question and keeps the draft.
    const asked = run(FIXTURES.refused, [{ type: 'leave' }]).state;
    expect(asked.dialog).toBe(true);
    expect(run(asked, [{ type: 'leave' }]).state).toEqual(FIXTURES.refused);
    // Discard with no question open does nothing.
    for (const phase of ['editing', 'refused', 'retryable', 'idError'] as const) {
      expect(run(FIXTURES[phase], [{ type: 'discard' }]).state).toEqual(FIXTURES[phase]);
    }

    // A press on the form proves the person is there: edit, Save and Try again clear `left`.
    const notSavedLeft = { ...FIXTURES.notSaved, left: true };
    const edited = run(notSavedLeft, [{ type: 'edit', patch: { amount: '46.000' } }]).state;
    expect(edited).toMatchObject({ phase: 'editing', left: false });
    const sent = run(edited, [
      { type: 'save', opener: 'ready', language: 'vi' },
      { type: 'created', operationId: 'id-1', result: { status: 'not-committed', reason: 'overflow' } },
    ]).state;
    expect(sent).toMatchObject({ phase: 'refused', left: false });
    expect(run(notSavedLeft, [{ type: 'save', opener: 'ready', language: 'vi' }]).state.left).toBe(false);
    expect(run(notSavedLeft, [{ type: 'tryAgain', opener: 'ready' }]).state.left).toBe(false);
    // open() on a left, locked draft clears `left`, so a refusal then shows on the form.
    const back = run(FIXTURES.saving, [
      { type: 'leave' },
      { type: 'open' },
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'overflow' } },
    ]).state;
    expect(back).toMatchObject({ phase: 'refused', left: false });

    // The opener state read at a press is cleared by the next edit.
    const notReady = run(FIXTURES.editing, [{ type: 'save', opener: 'opening', language: 'vi' }]).state;
    expect(notReady.openerAtPress).toBe('opening');
    expect(run(notReady, [{ type: 'edit', patch: { note: 'x' } }]).state.openerAtPress).toBeNull();
    const idErrorNotReady = { ...FIXTURES.idError, openerAtPress: 'opening' as const };
    expect(run(idErrorNotReady, [{ type: 'edit', patch: { note: 'x' } }]).state.openerAtPress).toBeNull();

    // A failed reopen keeps the reason of the retryable draft.
    const reopenFailed = run(FIXTURES.retryable, [
      { type: 'tryAgain', opener: 'failed' },
      { type: 'reopened', operationId: OP, ready: false, opener: 'failed' },
    ]).state;
    expect(reopenFailed).toMatchObject({ phase: 'retryable', notice: { kind: 'retryable', reason: 'storage-error' } });
    const reopenReady = run(FIXTURES.retryable, [
      { type: 'tryAgain', opener: 'failed' },
      { type: 'reopened', operationId: OP, ready: true, opener: 'ready' },
    ]).state;
    expect(reopenReady).toMatchObject({ phase: 'saving', notice: null });

    // operation-reused, then unknown, then a resolve without an entry: still the earlier-version notice.
    const reusedThenUnknown = run(FIXTURES.saving, [
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'operation-reused' } },
      { type: 'resolved', operationId: OP, result: { status: 'unknown' } },
      { type: 'tryAgain', opener: 'ready' },
      { type: 'resolved', operationId: OP, result: { status: 'committed', entry: null, reason: 'stored-value-problem' } },
    ]).state;
    expect(reusedThenUnknown.outcome).toEqual(EARLIER_HERE);
    const reusedThenEqual = run(FIXTURES.saving, [
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'operation-reused' } },
      { type: 'resolved', operationId: OP, result: { status: 'unknown' } },
      { type: 'tryAgain', opener: 'ready' },
      { type: 'resolved', operationId: OP, result: { status: 'committed', entry: SAME_ENTRY } },
    ]).state;
    expect(reusedThenEqual.outcome).toEqual(EARLIER_HERE);

    // Counts in a row: a storage error ends a row of unknowns, an unknown ends a row of storage errors.
    const afterUnknowns = run({ ...FIXTURES.saving, unknownInARow: 1 }, [
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'storage-error' } },
    ]).state;
    expect(afterUnknowns).toMatchObject({ unknownInARow: 0, retryableInARow: 1 });
    const afterErrors = run({ ...FIXTURES.saving, retryableInARow: 1 }, [
      { type: 'created', operationId: OP, result: { status: 'unknown' } },
    ]).state;
    expect(afterErrors).toMatchObject({ unknownInARow: 1, retryableInARow: 0 });

    // An outcome nobody took survives a later draft that is left unchanged or discarded.
    const taken = { month: '2027-05', kind: 'expense', notice: 'saved', operationId: 'op-0' } as DraftState['outcome'];
    expect(run({ ...FIXTURES.editing, fields: DEFAULT_FIELDS, outcome: taken }, [{ type: 'leave' }]).state.outcome).toEqual(taken);
    expect(run({ ...FIXTURES.retryable, dialog: true, outcome: taken }, [{ type: 'discard' }]).state.outcome).toEqual(taken);

    // The entry IDs of a refusal stay for the message.
    const named = run(FIXTURES.saving, [
      { type: 'created', operationId: OP, result: { status: 'not-committed', reason: 'stored-value-problem', ids: ['e-7', 'e-9'] } },
    ]).state;
    expect(named.notice).toEqual({ kind: 'refusal', reason: 'stored-value-problem', ids: ['e-7', 'e-9'] });
  });

  it('maps every reason of createEntry to a message', () => {
    expect(REASON_MESSAGES['storage-error'].key).toBe('notSaved');
    expect(REASON_MESSAGES.malformed.key).toBe('cannotBeSaved');
    expect(REASON_MESSAGES.zero).toEqual({ key: 'amountZero', target: 'amount' });
    expect(Object.keys(REASON_MESSAGES)).toHaveLength(17);
  });
});
