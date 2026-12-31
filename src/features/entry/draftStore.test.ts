import type { LocalDate } from '../../shared/rules/localDate';
import type { DraftState } from './draftPhases';
import { createDraftStore, STALL_MS, STILL_SAVING_MS, type DraftStore, type DraftTimers } from './draftStore';
import type {
  EntryCommand,
  EntryOpenerState,
  EntryOpenerStatus,
  EntryPort,
  EntryRecord,
  EntryResolveResult,
  EntrySaveResult,
} from './ports';

const date = (text: string) => text as LocalDate;

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void };

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const flush = async () => {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
};

function openerState(status: EntryOpenerStatus): EntryOpenerState {
  switch (status) {
    case 'failed':
      return { status, error: new Error('closed by the test') };
    case 'too-new':
      return { status, version: 2 };
    default:
      return { status };
  }
}

/** A port whose calls wait until the test answers them; every call is recorded in order. */
function fakePort() {
  const fake = {
    status: 'ready' as EntryOpenerStatus,
    log: [] as string[],
    creates: [] as EntryCommand[],
    resolves: [] as string[],
    retries: 0,
    createAnswers: [] as Deferred<EntrySaveResult>[],
    resolveAnswers: [] as Deferred<EntryResolveResult>[],
    retryAnswers: [] as Deferred<void>[],
  };
  const port: EntryPort = {
    getState: () => openerState(fake.status),
    subscribe: () => () => undefined,
    retry: () => {
      fake.retries += 1;
      fake.log.push('retry');
      const answer = deferred<void>();
      fake.retryAnswers.push(answer);
      return answer.promise;
    },
    repository: {
      createEntry: (command) => {
        fake.creates.push(command);
        fake.log.push(`create ${command.operationId}`);
        const answer = deferred<EntrySaveResult>();
        fake.createAnswers.push(answer);
        return answer.promise;
      },
      resolveOperation: (operationId) => {
        fake.resolves.push(operationId);
        fake.log.push(`resolve ${operationId}`);
        const answer = deferred<EntryResolveResult>();
        fake.resolveAnswers.push(answer);
        return answer.promise;
      },
    },
  };
  return { fake, port };
}

function setup(options: { timers?: DraftTimers } = {}) {
  const { fake, port } = fakePort();
  const ids = { made: 0, fail: false };
  const today = { value: date('2027-05-21'), reads: 0 };
  const store = createDraftStore({
    port,
    newOperationId: () => {
      ids.made += 1;
      if (ids.fail) throw new Error('no ID source');
      return `id-${ids.made}`;
    },
    readToday: () => {
      today.reads += 1;
      return today.value;
    },
    // Timers that never fire unless a test passes its own: no real 15 s timer outlives a test.
    timers: options.timers ?? { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  return { store, fake, ids, today };
}

const last = <T>(items: readonly T[]): T => items[items.length - 1]!;

async function answerCreate(fake: ReturnType<typeof fakePort>['fake'], result: EntrySaveResult) {
  last(fake.createAnswers).resolve(result);
  await flush();
}

async function answerResolve(fake: ReturnType<typeof fakePort>['fake'], result: EntryResolveResult) {
  last(fake.resolveAnswers).resolve(result);
  await flush();
}

function typed(store: DraftStore, amount = '45.000') {
  store.open();
  store.edit({ amount, note: 'cafe' });
}

const fieldsAndId = (state: DraftState) => ({ fields: state.fields, operationId: state.operationId, command: state.command });

const ENTRY: EntryRecord = {
  id: 'entry-1',
  kind: 'expense',
  amount: 45000,
  categoryCode: 'food',
  localDate: date('2027-05-21'),
  description: 'cafe',
};

describe('draft store', () => {
  it('makes and spends operation IDs and port calls exactly as the table says', async () => {
    // After a refusal, a storage error or a resolve not-committed: one ID, at the first edit or at Save.
    const toDefinite: Record<string, (s: ReturnType<typeof setup>) => Promise<void>> = {
      refusal: ({ fake }) => answerCreate(fake, { status: 'not-committed', reason: 'overflow' }),
      'storage-error': ({ fake }) => answerCreate(fake, { status: 'not-committed', reason: 'storage-error' }),
      'resolve not-committed': async ({ store, fake }) => {
        await answerCreate(fake, { status: 'unknown' });
        store.tryAgain();
        await answerResolve(fake, { status: 'not-committed' });
      },
    };
    for (const [name, reach] of Object.entries(toDefinite)) {
      for (const first of ['edit', 'save'] as const) {
        const s = setup();
        typed(s.store);
        s.store.save('vi');
        await reach(s);
        expect({ name, first, ids: s.ids.made }).toEqual({ name, first, ids: 1 });
        if (first === 'edit') s.store.edit({ note: 'cafe sang' });
        s.store.save('vi');
        expect({ name, first, ids: s.ids.made }).toEqual({ name, first, ids: 2 });
        s.store.edit({ note: 'x' });
        expect(s.ids.made).toBe(2);
        expect(s.fake.creates).toHaveLength(2);
        expect(s.fake.creates[1]!.operationId).toBe('id-2');
        expect(s.fake.creates[1]!.operationId).not.toBe(s.fake.creates[0]!.operationId);
      }
    }

    // Try again after a storage error sends the stored command with the earlier ID and makes no ID.
    {
      const { store, fake, ids } = setup();
      typed(store);
      store.save('vi');
      await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
      store.tryAgain();
      expect(fake.creates).toHaveLength(2);
      expect(fake.creates[1]).toEqual(fake.creates[0]);
      expect(ids.made).toBe(1);
    }

    // In unknown, resolving and reused no event makes an ID or calls createEntry; Try again only resolves.
    {
      const { store, fake, ids } = setup();
      typed(store);
      store.save('vi');
      await answerCreate(fake, { status: 'unknown' });
      const events = (s: DraftStore) => {
        s.edit({ amount: '1' });
        s.edit({ kind: 'income' });
        s.open();
        s.save('vi');
        s.leave();
        s.open();
        s.discard();
      };
      events(store);
      expect(store.getState().phase).toBe('unknown');
      store.tryAgain();
      expect(store.getState().phase).toBe('resolving');
      events(store);
      store.tryAgain();
      expect(fake.resolves).toEqual(['id-1']);
      await answerResolve(fake, { status: 'unknown' });
      store.tryAgain();
      await answerResolve(fake, { status: 'committed', entry: ENTRY });
      expect(fake.resolves).toEqual(['id-1', 'id-1']);
      expect(fake.creates).toHaveLength(1);
      expect(ids.made).toBe(1);
      expect(store.getState().outcome).toEqual({ month: '2027-05', kind: 'expense', notice: 'saved', operationId: 'id-1' });

      const reused = setup();
      typed(reused.store);
      reused.store.save('vi');
      await answerCreate(reused.fake, { status: 'not-committed', reason: 'operation-reused' });
      expect(reused.store.getState().phase).toBe('reused');
      events(reused.store);
      reused.store.tryAgain();
      expect(reused.fake.resolves).toEqual(['id-1']);
      expect(reused.fake.creates).toHaveLength(1);
      expect(reused.ids.made).toBe(1);
    }

    // A rejected resolveOperation gives unknown.
    {
      const { store, fake } = setup();
      typed(store);
      store.save('vi');
      await answerCreate(fake, { status: 'unknown' });
      store.tryAgain();
      last(fake.resolveAnswers).reject(new Error('read failed'));
      await flush();
      expect(store.getState()).toMatchObject({ phase: 'unknown', unknownInARow: 2, operationId: 'id-1' });
    }

    // open() in refused, retryable, reopening, saving, unknown, resolving, reused and notSaved changes no field and no ID.
    {
      const reach: Record<string, (s: ReturnType<typeof setup>) => Promise<void>> = {
        refused: ({ fake }) => answerCreate(fake, { status: 'not-committed', reason: 'overflow' }),
        retryable: ({ fake }) => answerCreate(fake, { status: 'not-committed', reason: 'storage-error' }),
        reopening: async ({ store, fake }) => {
          await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
          fake.status = 'failed';
          store.tryAgain();
        },
        saving: async () => undefined,
        unknown: ({ fake }) => answerCreate(fake, { status: 'unknown' }),
        resolving: async ({ store, fake }) => {
          await answerCreate(fake, { status: 'unknown' });
          store.tryAgain();
        },
        reused: ({ fake }) => answerCreate(fake, { status: 'not-committed', reason: 'operation-reused' }),
        notSaved: async ({ store, fake }) => {
          store.leave();
          await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
        },
      };
      for (const [phase, go] of Object.entries(reach)) {
        const s = setup();
        typed(s.store);
        s.store.save('vi');
        await go(s);
        expect(s.store.getState().phase).toBe(phase);
        const before = fieldsAndId(s.store.getState());
        s.store.open();
        s.store.open();
        expect({ phase, ...fieldsAndId(s.store.getState()), ids: s.ids.made }).toEqual({ phase, ...before, ids: 1 });
      }
    }

    // A result with another operation ID, given to the store's entry for results, changes nothing.
    {
      const { store, fake } = setup();
      typed(store);
      store.save('vi');
      await answerCreate(fake, { status: 'committed', replayed: false, entry: ENTRY });
      const outcome = store.getState().outcome;
      typed(store);
      store.save('vi');
      const before = store.getState();
      store.deliver({ call: 'create', operationId: 'id-1', result: { status: 'committed', replayed: true, entry: ENTRY } });
      store.deliver({ call: 'create', operationId: 'other', result: { status: 'not-committed', reason: 'storage-error' } });
      store.deliver({ call: 'resolve', operationId: 'other', result: { status: 'committed', entry: { ...ENTRY, amount: 1 } } });
      expect(store.getState()).toBe(before);
      expect(store.getState().outcome).toBe(outcome);

      // takeOutcome with another ID leaves the slot; with its own ID it clears it.
      store.takeOutcome('id-2');
      expect(store.getState().outcome).toEqual(outcome);
      store.takeOutcome('id-1');
      expect(store.getState().outcome).toBeNull();
    }

    // A committed without an entry writes the month of the stored command.
    {
      const { store, fake, today } = setup();
      // Typed on 2027-06-01: the command, and so the month, carries the date the form shows.
      today.value = date('2027-06-01');
      typed(store);
      store.edit({ kind: 'income' });
      store.save('vi');
      await answerCreate(fake, { status: 'committed', replayed: false, entry: null, reason: 'deleted' });
      expect(store.getState().outcome).toEqual({ month: '2027-06', kind: 'income', notice: 'saved', operationId: 'id-1' });
      expect(fake.creates[0]).toMatchObject({ kind: 'income', categoryCode: 'income', localDate: '2027-06-01' });
    }
  });

  it('starts one call for two presses in one turn and reads the opener and today at the press', async () => {
    const { store, fake, today } = setup();
    typed(store);
    store.save('vi');
    store.save('vi');
    expect(fake.creates).toHaveLength(1);
    // The call starts in the same turn as the press, before any await.
    expect(store.getState().phase).toBe('saving');
    await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });

    // Try again twice in one turn: one call.
    store.tryAgain();
    store.tryAgain();
    expect(fake.creates).toHaveLength(2);
    await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
    expect(store.getState().retryableInARow).toBe(2);

    // The opener fails without a notification: Try again retries it before any createEntry.
    fake.status = 'failed';
    store.tryAgain();
    store.tryAgain();
    expect(fake.log.slice(2)).toEqual(['retry']);
    fake.status = 'ready';
    last(fake.retryAnswers).resolve();
    await flush();
    expect(fake.log.slice(2)).toEqual(['retry', 'create id-1']);
    await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });

    // Ready at the press: no retry().
    store.tryAgain();
    expect(fake.retries).toBe(1);
    await answerCreate(fake, { status: 'committed', replayed: false, entry: ENTRY });

    // Save with the opener failed at the press sends nothing and records the state it read.
    typed(store);
    fake.status = 'failed';
    store.save('vi');
    expect(fake.creates).toHaveLength(4);
    expect(store.getState()).toMatchObject({ phase: 'editing', openerAtPress: 'failed' });

    // Today is read at the press: a form typed before midnight saves with the date it shows,
    // and a shown date after today at the press sends nothing and moves the form to today.
    fake.status = 'ready';
    today.value = date('2027-05-22');
    store.save('vi');
    expect(last(fake.creates).localDate).toBe('2027-05-21');
    expect(store.getState().shownDate).toBe('2027-05-21');
    await answerCreate(fake, { status: 'committed', replayed: false, entry: ENTRY });
    typed(store);
    expect(store.getState().shownDate).toBe('2027-05-22');
    today.value = date('2027-05-21');
    store.save('vi');
    expect(fake.creates).toHaveLength(5);
    expect(store.getState()).toMatchObject({ phase: 'refused', shownDate: '2027-05-21', notice: { kind: 'refusal', reason: 'future' } });
    store.save('vi');
    expect(last(fake.creates).localDate).toBe('2027-05-21');
  });

  it('pins the shown date at the first edit and keeps it until the press', () => {
    const { store, today } = setup();
    store.open();
    expect(store.getState().shownDate).toBeNull();
    store.edit({ amount: '4' });
    today.value = date('2027-05-22');
    store.edit({ amount: '45' });
    expect(store.getState().shownDate).toBe('2027-05-21');
  });

  it('treats a rejected or throwing createEntry as unknown and a rejected retry() as an opener still down', async () => {
    const { store, fake, ids } = setup();
    typed(store);
    store.save('vi');
    last(fake.createAnswers).reject(new Error('lost'));
    await flush();
    expect(store.getState()).toMatchObject({ phase: 'unknown', operationId: 'id-1' });

    const second = setup();
    typed(second.store);
    second.store.save('vi');
    await answerCreate(second.fake, { status: 'not-committed', reason: 'device-error' });
    second.fake.status = 'failed';
    second.store.tryAgain();
    expect(second.store.getState().phase).toBe('reopening');
    second.store.edit({ amount: '1' });
    second.store.leave();
    second.store.discard();
    second.store.tryAgain();
    expect(second.fake.retries).toBe(1);
    second.fake.status = 'ready';
    last(second.fake.retryAnswers).reject(new Error('reopen failed'));
    await flush();
    expect(second.fake.creates).toHaveLength(1);
    // The person left during the reopen: the draft waits as not saved, retryable, with the opener error.
    expect(second.store.getState()).toMatchObject({ phase: 'notSaved', lateAs: 'retryable', openerAtPress: 'failed' });
    second.store.open();
    expect(second.store.getState()).toMatchObject({ phase: 'retryable', fields: { amount: '45.000' }, operationId: 'id-1' });
    expect(ids.made + second.ids.made).toBe(2);

    // A createEntry that throws before it returns a promise counts as unknown too.
    const throwing = createDraftStore({
      port: {
        ...fakePort().port,
        repository: {
          createEntry: () => {
            throw new Error('sync throw');
          },
          resolveOperation: () => new Promise(() => undefined),
        },
      },
      newOperationId: () => 'id-t',
      readToday: () => date('2027-05-21'),
    });
    throwing.open();
    throwing.edit({ amount: '45000' });
    throwing.save('vi');
    await flush();
    expect(throwing.getState()).toMatchObject({ phase: 'unknown', operationId: 'id-t' });
  });

  it('shows still saving at 2 s and the advice at 15 s, from each press, until the call settles', async () => {
    jest.useFakeTimers();
    try {
      const { store, fake, ids } = setup({ timers: { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (h) => clearTimeout(h as never) } });
      typed(store);
      store.save('vi');
      jest.advanceTimersByTime(STILL_SAVING_MS - 1);
      expect(store.getState().slow).toBe(false);
      jest.advanceTimersByTime(1);
      expect(store.getState()).toMatchObject({ slow: true, stall: false });
      jest.advanceTimersByTime(STALL_MS - STILL_SAVING_MS);
      expect(store.getState()).toMatchObject({ slow: true, stall: true });
      jest.advanceTimersByTime(60_000);
      expect(fake.creates).toHaveLength(1);
      expect(ids.made).toBe(1);

      await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
      expect(store.getState()).toMatchObject({ slow: false, stall: false });
      jest.advanceTimersByTime(STALL_MS);
      expect(store.getState()).toMatchObject({ slow: false, stall: false });

      // A resolve that never settles gets its own notices from its press.
      store.tryAgain();
      await answerCreate(fake, { status: 'unknown' });
      expect(store.getState()).toMatchObject({ phase: 'unknown', slow: false, stall: false });
      store.tryAgain();
      jest.advanceTimersByTime(STILL_SAVING_MS - 1);
      expect(store.getState().slow).toBe(false);
      jest.advanceTimersByTime(STALL_MS);
      expect(store.getState()).toMatchObject({ phase: 'resolving', slow: true, stall: true });
      expect(fake.creates).toHaveLength(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps the outcome until a shell takes it, with no listener and no callback', async () => {
    const { store, fake } = setup();
    const unsubscribe = store.subscribe(() => undefined);
    typed(store);
    store.save('vi');
    unsubscribe();
    await answerCreate(fake, { status: 'committed', replayed: false, entry: ENTRY });
    expect(store.getState()).toMatchObject({ phase: 'none', outcome: { operationId: 'id-1', notice: 'saved' } });
    let seen = 0;
    store.subscribe(() => {
      seen += 1;
    });
    store.open();
    expect(store.getState().outcome).toMatchObject({ operationId: 'id-1' });
    store.takeOutcome('id-1');
    expect(store.getState().outcome).toBeNull();
    expect(seen).toBe(2);
  });

  it('treats a retry() that resolves with the opener still failed as not ready, and sends nothing while it opens', async () => {
    const { store, fake } = setup();
    typed(store);
    store.save('vi');
    await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
    // The real retry() resolves when the reopen fails; the opener stays failed.
    fake.status = 'failed';
    store.tryAgain();
    last(fake.retryAnswers).resolve();
    await flush();
    expect(fake.creates).toHaveLength(1);
    expect(store.getState()).toMatchObject({ phase: 'retryable', openerAtPress: 'failed', retryableInARow: 1 });
    // While the opener is opening, Try again sends nothing.
    fake.status = 'opening';
    store.tryAgain();
    expect(fake.creates).toHaveLength(1);
    expect(fake.retries).toBe(1);
    expect(store.getState()).toMatchObject({ phase: 'retryable', openerAtPress: 'opening' });
  });

  it('counts the 15 s from the press through a reopen that then sends', async () => {
    jest.useFakeTimers();
    try {
      const { store, fake } = setup({ timers: { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (h) => clearTimeout(h as never) } });
      typed(store);
      store.save('vi');
      await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
      fake.status = 'failed';
      store.tryAgain();
      jest.advanceTimersByTime(10_000);
      fake.status = 'ready';
      last(fake.retryAnswers).resolve();
      await flush();
      expect(store.getState().phase).toBe('saving');
      jest.advanceTimersByTime(STALL_MS - 10_000);
      expect(store.getState()).toMatchObject({ phase: 'saving', slow: true, stall: true });
    } finally {
      jest.useRealTimers();
    }
  });

  it('starts a new row of storage errors after an unknown', async () => {
    const { store, fake } = setup();
    typed(store);
    store.save('vi');
    await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
    store.tryAgain();
    await answerCreate(fake, { status: 'unknown' });
    store.tryAgain();
    await answerResolve(fake, { status: 'not-committed' });
    store.tryAgain();
    await answerCreate(fake, { status: 'not-committed', reason: 'storage-error' });
    // The second storage error of the draft, but not in a row: the first message again.
    expect(store.getState()).toMatchObject({ phase: 'retryable', retryableInARow: 1, unknownInARow: 0 });
  });

  it('keeps every field through a failing ID source and makes the ID again on Add or Try again', () => {
    const { store, fake, ids } = setup();
    ids.fail = true;
    store.open();
    expect(store.getState()).toMatchObject({ phase: 'idError', operationId: null });
    store.edit({ amount: '45.000' });
    store.save('vi');
    expect(fake.creates).toHaveLength(0);
    store.open();
    expect(ids.made).toBe(2);
    expect(store.getState().phase).toBe('idError');
    ids.fail = false;
    store.tryAgain();
    expect(store.getState()).toMatchObject({ phase: 'editing', operationId: 'id-3', fields: { amount: '45.000' } });
    store.save('vi');
    expect(fake.creates[0]).toMatchObject({ operationId: 'id-3', amount: 45000 });
  });
});
