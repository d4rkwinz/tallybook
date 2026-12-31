import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { openNodeDatabase } from '../data/testing/nodeDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import { BackHandler } from 'react-native';
import { entryFormCopy, shellCopy } from '../shared/i18n/entryFormCopy';
import { ledgerCopy } from '../shared/i18n/ledgerCopy';
import type { Language } from '../shared/rules/language';
import App from './App';

// The whole App on the real opener and repository over a node:sqlite file.
// Only the leaves are replaced: the driver (with faults and a held COMMIT or
// open), the clock, the ID source of the draft and the device language.
type MockGate = { promise: Promise<void>; release: () => void };
type MockDriver = import('../data/sqlite/driver').SqlDriver;
type MockFaultFactory = FaultFactory;
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-21' as LocalDate };
const mockIds = { next: [] as string[], made: 0 };
const mockDb = {
  dir: null as TempDir | null,
  opener: undefined as DatabaseOpener | undefined,
  factory: undefined as FaultFactory | undefined,
  commitGate: null as MockGate | null,
  /** The statements that commitGate holds; COMMIT unless a test holds another one. */
  holdPattern: /^\s*COMMIT/i,
  openGate: null as MockGate | null,
};

jest.mock('expo-localization', () => ({
  useLocales: jest.fn(),
  getCalendars: () => [{ timeZone: 'Asia/Ho_Chi_Minh' }],
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../platform/useLocalToday', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react');
  return {
    useLocalToday: () => {
      const [today, setToday] = useState(mockClock.today);
      mockClock.publish = setToday;
      return today;
    },
  };
});
jest.mock('../platform/today', () => ({ readToday: () => mockClock.today }));
jest.mock('../platform/operationId', () => ({
  newOperationId: () => {
    mockIds.made += 1;
    return mockIds.next.shift() ?? jest.requireActual('node:crypto').randomUUID();
  },
}));
jest.mock('../data/ledgerDatabase', () => {
  const { createDatabaseOpener } = jest.requireActual('../data/openDatabase');
  const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
  const { createFaultFactory } = jest.requireActual('../data/testing/faultDriver');
  const crypto = jest.requireActual('node:crypto');
  /** Holds each COMMIT (or each statement of holdPattern) while a gate is set, then runs it. */
  const holdCommit = (inner: MockDriver): MockDriver => ({
    exec: async (sql) => {
      const gate = mockDb.holdPattern.test(sql) ? mockDb.commitGate : null;
      if (gate) await gate.promise;
      return inner.exec(sql);
    },
    run: (sql, params) => inner.run(sql, params),
    get: (sql, params) => inner.get(sql, params),
    all: (sql, params) => inner.all(sql, params),
    inTransaction: () => inner.inTransaction(),
    close: () => inner.close(),
  });
  return {
    ledgerDatabase: () => {
      if (!mockDb.opener) {
        const file = mockDb.dir!.file('tallybook.db');
        const factory: MockFaultFactory = createFaultFactory(async () => holdCommit(await openNodeDriver(file)));
        mockDb.factory = factory;
        mockDb.opener = createDatabaseOpener(
          async () => {
            const gate = mockDb.openGate;
            if (gate) await gate.promise;
            return factory.open();
          },
          {
            entries: {
              clock: () => mockClock.today,
              newId: () => crypto.randomUUID(),
              hash: async (text: string) => crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
            },
          },
        );
      }
      return mockDb.opener;
    },
  };
});

function gate(): MockGate {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

function deviceLanguage(languageCode: string): void {
  jest.mocked(useLocales).mockReturnValue([{ languageCode } as Locale]);
}

/** The rows on disk, read on a connection of their own. */
function storedRows(): { kind: string; amount: number; localDate: string; description: string }[] {
  const db = openNodeDatabase(mockDb.dir!.file('tallybook.db'));
  try {
    return db.prepare('SELECT kind, amount, localDate, description FROM entry ORDER BY seq').all() as never;
  } finally {
    db.close();
  }
}

/** The current driver of the opener, for faults. */
const driver = () => mockDb.factory!.drivers[mockDb.factory!.drivers.length - 1]!;
const draft = () => globalThis.__tallybookEntryDraft!.getState();
const flush = () => act(async () => undefined);
/**
 * Lets the opener's queue, the store and React settle. The queue is awaited
 * only while no gate holds it; a held queue gets a few turns instead.
 */
const settle = async (times = 3) => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      if (!mockDb.commitGate && !mockDb.openGate) await mockDb.opener?.settled();
      await new Promise((resolve) => setImmediate(resolve));
    });
  }
};

const ledgerRows = () =>
  screen
    .queryAllByTestId(/^transaction-row-/)
    .filter((node) => !String(node.props.testID).endsWith('-badge'))
    .map((node) => String(node.props.accessibilityLabel));

const tab = (name: string) => screen.getByRole('tab', { name });
const pressAdd = () => fireEvent.press(tab('Ghi giao dịch'));
const pressLedger = () => fireEvent.press(tab('Sổ'));
const amountField = () => screen.getByLabelText('Số tiền (₫)');
const noteField = () => screen.getByLabelText('Ghi chú');
const saveButton = () => screen.getByRole('button', { name: 'Lưu' });
const tryAgainButtons = () => screen.queryAllByRole('button', { name: 'Thử lại' });

async function resetWorld() {
  mockDb.commitGate?.release();
  mockDb.openGate?.release();
  mockDb.commitGate = null;
  mockDb.openGate = null;
  mockDb.holdPattern = /^\s*COMMIT/i;
  const opener = mockDb.opener;
  mockDb.opener = undefined;
  mockDb.factory = undefined;
  globalThis.__tallybookEntryDraft = undefined;
  if (opener) await opener.close();
}

beforeEach(() => {
  mockDb.dir = makeTempDir();
  mockClock.today = '2027-05-21' as LocalDate;
  mockIds.next = [];
  mockIds.made = 0;
  deviceLanguage('vi');
  globalThis.__tallybookEntryDraft = undefined;
});

afterEach(async () => {
  jest.useRealTimers();
  await resetWorld();
  mockDb.dir?.remove();
});

const form = entryFormCopy.vi;
const shell = shellCopy.vi;

type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
let backHandlers: BackListener[] = [];
const pressBack = () =>
  act(async () => {
    backHandlers.some((handler) => handler({} as never) === true);
  });

beforeEach(() => {
  backHandlers = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_type, handler) => {
    backHandlers.push(handler);
    return {
      remove: () => {
        backHandlers = backHandlers.filter((h) => h !== handler);
      },
    };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function freshWorld() {
  await resetWorld();
  mockDb.dir?.remove();
  mockDb.dir = makeTempDir();
}

function spyOnOpener() {
  const opener = mockDb.opener!;
  return {
    create: jest.spyOn(opener.repository, 'createEntry'),
    resolve: jest.spyOn(opener.repository, 'resolveOperation'),
    retry: jest.spyOn(opener, 'retry'),
  };
}

/** Renders the App and starts a save of 45.000 that the gate holds, then leaves for the Ledger. */
async function leaveHeldSave(hold: RegExp, arm: () => void = () => undefined) {
  const view = await render(<App />);
  await settle();
  const spies = spyOnOpener();
  await pressAdd();
  await fireEvent.changeText(amountField(), '45.000');
  mockDb.holdPattern = hold;
  mockDb.commitGate = gate();
  arm();
  await fireEvent.press(saveButton());
  await settle(10);
  expect(draft().phase).toBe('saving');
  await pressLedger();
  expect(tab('Sổ')).toBeSelected();
  expect(screen.getByText(shell.bannerSaving)).toBeOnTheScreen();
  return { view, spies, id: draft().operationId };
}

/** Runs SQL on the file through a connection of its own, past any CHECK. */
function rawExec(sql: string): void {
  const db = openNodeDatabase(mockDb.dir!.file('tallybook.db'));
  try {
    db.exec(`PRAGMA ignore_check_constraints = ON; ${sql}; PRAGMA ignore_check_constraints = OFF;`);
  } finally {
    db.close();
  }
}

async function release() {
  mockDb.commitGate!.release();
  mockDb.commitGate = null;
  await settle();
}

describe('App leave', () => {
  it(
    'leaving a held save keeps the draft and Add reopens it',
    async () => {
      const { spies, id } = await leaveHeldSave(/^\s*COMMIT/i);
      // The Ledger keeps its snapshot under the banner.
      expect(screen.getAllByText('0 ₫').length).toBeGreaterThan(0);
      expect(screen.queryByText(ledgerCopy.vi.reading)).toBeNull();
      await pressAdd();
      expect(draft()).toMatchObject({ phase: 'saving', operationId: id, left: false });
      expect(amountField().props.value).toBe('45.000');
      expect(amountField().props.editable).toBe(false);
      expect(saveButton()).toBeDisabled();
      await release();
      expect(spies.create).toHaveBeenCalledTimes(1);
      expect(storedRows()).toHaveLength(1);
    },
    20_000,
  );

  it(
    'shows each late result on the Ledger and reopens the draft',
    async () => {
      // A held save dated today commits while the Ledger shows 0 ₫.
      {
        const { view } = await leaveHeldSave(/^\s*COMMIT/i);
        expect(screen.getAllByText('0 ₫').length).toBeGreaterThan(0);
        await release();
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(screen.getAllByText('45.000 ₫').length).toBeGreaterThan(0);
        expect(ledgerRows()).toEqual(['Ăn uống, Chi 45.000 ₫']);
        expect(screen.queryByText(ledgerCopy.vi.reading)).toBeNull();
        await view.unmount();
      }

      // A late storage-error: not saved; Open it opens the unlocked draft as retryable, whose
      // Try again sends the stored command with the same ID and ends with Saved.
      await freshWorld();
      {
        const { view, spies, id } = await leaveHeldSave(/^\s*BEGIN/i, () => driver().failOn(/^INSERT INTO entry/i, 'before', 1));
        await release();
        expect(screen.getByText(shell.bannerNotSaved)).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: shell.bannerOpen }));
        expect(draft()).toMatchObject({ phase: 'retryable', operationId: id });
        expect(amountField().props.editable).toBe(true);
        expect(screen.getByTestId('entry-message')).toHaveTextContent(form.messages.notSaved);
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(spies.create).toHaveBeenCalledTimes(2);
        expect(spies.create.mock.calls[1]![0]).toEqual(spies.create.mock.calls[0]![0]);
        expect(spies.create.mock.calls[1]![0].operationId).toBe(id);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(storedRows()).toHaveLength(1);
        await view.unmount();
      }

      // A late overflow: Open it opens the draft as refused with the overflow message; an edit
      // and Save send a new operation ID.
      await freshWorld();
      {
        // A stored row of the largest amount makes the month's total too large for one more entry.
        const { view, spies, id } = await leaveHeldSave(/^\s*BEGIN/i, () =>
          rawExec("INSERT INTO entry VALUES ('big-1', 1, 'expense', 9007199254740991, 'VND', 'food', '2027-05-01', '', 0, 1)"),
        );
        await release();
        expect(screen.getByText(shell.bannerNotSaved)).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: shell.bannerOpen }));
        expect(draft().phase).toBe('refused');
        expect(screen.getByTestId('entry-message')).toHaveTextContent(form.messages.overflow);
        await fireEvent.changeText(amountField(), '46.000');
        await fireEvent.press(saveButton());
        await settle();
        expect(spies.create).toHaveBeenCalledTimes(2);
        expect(spies.create.mock.calls[1]![0].operationId).not.toBe(id);
        expect(spies.create.mock.calls[1]![0].amount).toBe(46000);
        await view.unmount();
      }

      // A late unknown: not sure; Open it opens the locked form whose only action is Try again,
      // which resolves with the draft ID and sends no createEntry.
      await freshWorld();
      {
        const { view, spies, id } = await leaveHeldSave(/^\s*COMMIT/i, () => driver().failOn('COMMIT', 'after', 1));
        await release();
        expect(screen.getByText(shell.bannerUnknown)).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: shell.bannerOpen }));
        expect(draft().phase).toBe('unknown');
        expect(amountField().props.editable).toBe(false);
        expect(saveButton()).toBeDisabled();
        expect(tryAgainButtons()).toHaveLength(1);
        expect(tryAgainButtons()[0]).toBeEnabled();
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(spies.resolve.mock.calls.map(([operationId]) => operationId)).toEqual([id]);
        expect(spies.create).toHaveBeenCalledTimes(1);
        expect(storedRows()).toHaveLength(1);
        await view.unmount();
      }
    },
    20_000,
  );

  it(
    'asks before discarding a typed draft and leaves an unchanged form at once',
    async () => {
      for (const language of ['vi', 'en'] as const) {
        await freshWorld();
        deviceLanguage(language);
        const copy = shellCopy[language];
        const formCopy = entryFormCopy[language];
        const addTab = () => screen.getByRole('tab', { name: copy.addTabName });
        const ledgerTab = () => screen.getByRole('tab', { name: copy.ledgerTab });
        const amount = () => screen.getByLabelText(formCopy.amountLabel);
        const view = await render(<App />);
        await settle();
        const spies = spyOnOpener();
        const ways: [string, () => Promise<void>][] = [
          ['back', pressBack],
          ['back arrow', () => fireEvent.press(screen.getByRole('button', { name: formCopy.back }))],
          ['Ledger tab', () => fireEvent.press(ledgerTab())],
        ];
        await fireEvent.press(addTab());
        await fireEvent.changeText(amount(), '45000');
        const id = draft().operationId;
        for (const [way, press] of ways) {
          // The question, with Keep editing and Discard.
          await press();
          expect({ way, question: screen.queryByText(copy.discardQuestion) !== null }).toEqual({ way, question: true });
          expect(screen.getByRole('button', { name: copy.discardKeep })).toBeOnTheScreen();
          expect(screen.getByRole('button', { name: copy.discardConfirm })).toBeOnTheScreen();
          // Keep editing keeps the draft on the form.
          await fireEvent.press(screen.getByRole('button', { name: copy.discardKeep }));
          expect(screen.queryByText(copy.discardQuestion)).toBeNull();
          expect(amount().props.value).toBe('45000');
          // Back with the question open closes it, and the form is still on screen.
          await press();
          await pressBack();
          expect({ way, question: screen.queryByText(copy.discardQuestion) !== null }).toEqual({ way, question: false });
          expect(addTab()).toBeSelected();
          expect(amount().props.value).toBe('45000');
          expect(draft().operationId).toBe(id);
        }
        // Discard sends no write; the next Add has an empty draft with a new ID.
        await pressBack();
        await fireEvent.press(screen.getByRole('button', { name: copy.discardConfirm }));
        expect(ledgerTab()).toBeSelected();
        expect(spies.create).not.toHaveBeenCalled();
        await fireEvent.press(addTab());
        expect(amount().props.value).toBe('');
        expect(draft().operationId).not.toBe(id);
        // An unchanged form leaves without a question; the next Add has today's date.
        await pressBack();
        expect(screen.queryByText(copy.discardQuestion)).toBeNull();
        expect(ledgerTab()).toBeSelected();
        mockClock.today = '2027-05-22' as LocalDate;
        await act(async () => mockClock.publish?.(mockClock.today));
        await fireEvent.press(addTab());
        expect(screen.getByTestId('entry-date')).toHaveTextContent(
          language === 'vi' ? 'Ngày: Hôm nay, 22 tháng 5' : 'Date: Today, May 22',
        );
        await view.unmount();
      }
    },
    20_000,
  );

  it(
    'discard while a call runs closes the dialog and changes nothing',
    async () => {
      /** A typed draft in retryable with the question open; `broken` leaves the opener failed. */
      async function retryableWithQuestion(broken: boolean) {
        await freshWorld();
        const view = await render(<App />);
        await settle();
        const spies = spyOnOpener();
        await pressAdd();
        await fireEvent.changeText(amountField(), '45.000');
        await fireEvent.changeText(noteField(), 'Phở');
        if (broken) {
          driver().failOn('BEGIN', 'before', 1);
          driver().inTransactionFault('throw', 1);
          mockDb.factory!.failOpens(1);
        } else {
          driver().failOn(/^INSERT INTO entry/i, 'before', 1);
        }
        await fireEvent.press(saveButton());
        await settle();
        expect(draft().phase).toBe('retryable');
        await pressBack();
        expect(screen.getByText(shell.discardQuestion)).toBeOnTheScreen();
        return { view, spies, store: globalThis.__tallybookEntryDraft! };
      }
      const discard = () => fireEvent.press(screen.getByRole('button', { name: shell.discardConfirm }));

      // A Save started through the store, then Discard: the held save commits.
      {
        const { view, spies, store } = await retryableWithQuestion(false);
        mockDb.commitGate = gate();
        await act(async () => store.save('vi'));
        await settle(10);
        const sent = { ...draft() };
        expect(sent.phase).toBe('saving');
        await discard();
        expect(screen.queryByText(shell.discardQuestion)).toBeNull();
        expect(draft()).toMatchObject({ phase: 'saving', operationId: sent.operationId, fields: sent.fields });
        expect(amountField().props.editable).toBe(false);
        expect(spies.create).toHaveBeenCalledTimes(2);
        mockDb.commitGate.release();
        mockDb.commitGate = null;
        await settle();
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(storedRows()).toHaveLength(1);
        await view.unmount();
      }

      // A Try again started through the store, then Discard: its storage error comes back
      // as the retryable message with the same ID.
      {
        const { view, spies, store } = await retryableWithQuestion(false);
        const id = draft().operationId;
        mockDb.holdPattern = /^\s*BEGIN/i;
        mockDb.commitGate = gate();
        driver().failOn(/^INSERT INTO entry/i, 'before', 1);
        await act(async () => store.tryAgain());
        await settle(10);
        expect(draft().phase).toBe('saving');
        await discard();
        expect(screen.queryByText(shell.discardQuestion)).toBeNull();
        expect(draft()).toMatchObject({ phase: 'saving', operationId: id, fields: { amount: '45.000', note: 'Phở' } });
        expect(spies.create).toHaveBeenCalledTimes(2);
        mockDb.commitGate.release();
        mockDb.commitGate = null;
        await settle();
        expect(draft()).toMatchObject({ phase: 'retryable', operationId: id });
        expect(screen.getByTestId('entry-message')).toHaveTextContent(form.notSavedAgain);
        expect(storedRows()).toHaveLength(0);
        await view.unmount();
      }

      // A Try again with a failed opener that holds retry(), then Discard: the reopen ends and the
      // stored command goes once.
      {
        const { view, spies, store } = await retryableWithQuestion(true);
        const id = draft().operationId;
        mockDb.openGate = gate();
        await act(async () => store.tryAgain());
        await settle(10);
        expect(draft().phase).toBe('reopening');
        await discard();
        expect(screen.queryByText(shell.discardQuestion)).toBeNull();
        expect(draft()).toMatchObject({ phase: 'reopening', operationId: id });
        expect(spies.retry).toHaveBeenCalledTimes(1);
        mockDb.openGate.release();
        mockDb.openGate = null;
        await settle();
        expect(spies.create).toHaveBeenCalledTimes(2);
        expect(spies.create.mock.calls[1]![0].operationId).toBe(id);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(storedRows()).toHaveLength(1);
        await view.unmount();
      }
    },
    20_000,
  );
});
